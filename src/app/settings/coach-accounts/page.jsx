"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Copy, KeyRound, ShieldCheck, ShieldOff, UserPlus, Wand2 } from "lucide-react";
import { Alert, Badge, Button, Card, Field, Input, SectionHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

/**
 * مدیریت حساب ورود مربی‌ها (فقط مدیر).
 * مدیر برای هر مربی نام کاربری و رمز تعریف می‌کند، رمز را تغییر می‌دهد و ورود را فعال/غیرفعال می‌کند.
 * وضعیت هر مربی: «بدون حساب» / «فعال» / «غیرفعال».
 */

const FILTERS = [
  { key: "ALL", label: "همه" },
  { key: "NONE", label: "بدون حساب" },
  { key: "ACTIVE", label: "فعال" },
  { key: "INACTIVE", label: "غیرفعال" },
];

const MODE_TITLES = {
  create: "ساخت حساب ورود",
  password: "تغییر رمز عبور",
  username: "تغییر نام کاربری",
};

// بدون کاراکترهای گمراه‌کننده (0/O و 1/l/I)
const PASSWORD_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generatePassword(length = 10) {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => PASSWORD_ALPHABET[b % PASSWORD_ALPHABET.length]).join("");
}

function statusOf(account) {
  if (!account.hasAccount) return "NONE";
  return account.isActive ? "ACTIVE" : "INACTIVE";
}

function StatusBadge({ account }) {
  const status = statusOf(account);
  if (status === "NONE") return <Badge variant="warning">بدون حساب</Badge>;
  if (status === "ACTIVE") return <Badge variant="success"><ShieldCheck size={13} /> فعال</Badge>;
  return <Badge variant="danger"><ShieldOff size={13} /> غیرفعال</Badge>;
}

export default function CoachAccountsPage() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");

  const [panel, setPanel] = useState(null); // { coachId, mode }
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [panelError, setPanelError] = useState("");
  const [credentials, setCredentials] = useState(null); // فقط همین نشست، برای یادداشت رمز
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/settings/coach-accounts", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در دریافت حساب مربی‌ها.");
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setError("");
        setAccounts(data.accounts || []);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    const c = { ALL: accounts.length, NONE: 0, ACTIVE: 0, INACTIVE: 0 };
    accounts.forEach((a) => {
      c[statusOf(a)] += 1;
    });
    return c;
  }, [accounts]);

  const visible = useMemo(
    () => (filter === "ALL" ? accounts : accounts.filter((a) => statusOf(a) === filter)),
    [accounts, filter]
  );

  function openPanel(account, mode) {
    setPanel({ coachId: account.coachId, mode });
    setUsername(mode === "username" ? account.username || "" : "");
    setPassword("");
    setPanelError("");
  }

  function closePanel() {
    setPanel(null);
    setPassword("");
    setPanelError("");
  }

  async function request(url, method, body) {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "عملیات انجام نشد.");
    return data;
  }

  function replaceAccount(next) {
    setAccounts((list) => list.map((a) => (a.coachId === next.coachId ? next : a)));
  }

  async function submit(account) {
    if (!panel || saving) return;
    setSaving(true);
    setPanelError("");
    try {
      if (panel.mode === "create") {
        const data = await request("/api/settings/coach-accounts", "POST", {
          coachId: account.coachId,
          username,
          password,
        });
        replaceAccount(data.account);
        setCredentials({ coachId: account.coachId, name: `${account.firstname} ${account.lastname}`, username, password });
      } else if (panel.mode === "password") {
        const data = await request(`/api/settings/coach-accounts/${account.coachId}`, "PATCH", { password });
        replaceAccount(data.account);
        setCredentials({
          coachId: account.coachId,
          name: `${account.firstname} ${account.lastname}`,
          username: account.username,
          password,
        });
      } else {
        const data = await request(`/api/settings/coach-accounts/${account.coachId}`, "PATCH", { username });
        replaceAccount(data.account);
      }
      setCopied(false);
      closePanel();
    } catch (e) {
      setPanelError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(account) {
    setError("");
    try {
      const data = await request(`/api/settings/coach-accounts/${account.coachId}`, "PATCH", {
        isActive: !account.isActive,
      });
      replaceAccount(data.account);
    } catch (e) {
      setError(e.message);
    }
  }

  async function copyCredentials() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(`نام کاربری: ${credentials.username}\nرمز عبور: ${credentials.password}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const n = formatPersianNumber;

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="COACH ACCOUNTS"
        title="حساب ورود مربی‌ها"
        description="برای هر مربی نام کاربری و رمز تعریف کنید تا بتواند وارد پنل مربی شود. می‌توانید رمز را تغییر دهید یا ورود را غیرفعال کنید."
      />

      <Button href="/settings" variant="ghost">
        <ChevronRight size={16} /> بازگشت به تنظیمات
      </Button>

      {error && <Alert variant="danger">{error}</Alert>}

      {credentials && (
        <Alert variant="success">
          <div className="space-y-2">
            <div className="font-extrabold">اطلاعات ورود «{credentials.name}» ذخیره شد.</div>
            <div className="text-xs font-semibold">
              این رمز فقط همین الان نمایش داده می‌شود؛ آن را یادداشت کنید و به مربی بدهید.
            </div>
            <div className="flex flex-wrap items-center gap-4 text-sm font-bold" dir="ltr">
              <span>username: {credentials.username}</span>
              <span>password: {credentials.password}</span>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={copyCredentials}>
                <Copy size={15} /> {copied ? "کپی شد" : "کپی"}
              </Button>
              <Button variant="ghost" onClick={() => setCredentials(null)}>
                بستن
              </Button>
            </div>
          </div>
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.key} variant={filter === f.key ? "primary" : "ghost"} onClick={() => setFilter(f.key)}>
            {f.label} ({n(counts[f.key])})
          </Button>
        ))}
      </div>

      <Card>
        {visible.length === 0 ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">
            {loading ? "در حال بارگذاری..." : "مربی‌ای برای نمایش وجود ندارد."}
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>مربی</TableCell>
                <TableCell header>وضعیت حساب</TableCell>
                <TableCell header>نام کاربری</TableCell>
                <TableCell header>ساخت حساب</TableCell>
                <TableCell header>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((a) => {
                const open = panel?.coachId === a.coachId;
                return (
                  <TableRow key={a.coachId}>
                    <TableCell className="font-extrabold">
                      {a.firstname} {a.lastname}
                      <div className="text-[11px] font-semibold text-text-muted" dir="ltr">{a.phone}</div>
                    </TableCell>
                    <TableCell><StatusBadge account={a} /></TableCell>
                    <TableCell dir="ltr">{a.username || "—"}</TableCell>
                    <TableCell>{a.createdAt ? formatPersianDate(a.createdAt) : "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {!a.hasAccount ? (
                          <Button variant="secondary" onClick={() => openPanel(a, "create")}>
                            <UserPlus size={15} /> ساخت حساب
                          </Button>
                        ) : (
                          <>
                            <Button variant="secondary" onClick={() => openPanel(a, "password")}>
                              <KeyRound size={15} /> تغییر رمز
                            </Button>
                            <Button variant="ghost" onClick={() => openPanel(a, "username")}>
                              تغییر نام کاربری
                            </Button>
                            <Button variant="ghost" onClick={() => toggleActive(a)}>
                              {a.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                            </Button>
                          </>
                        )}
                      </div>

                      {open && (
                        <div className="mt-3 space-y-3 rounded-2xl border border-border bg-surface-muted/60 p-4">
                          <div className="text-sm font-extrabold">{MODE_TITLES[panel.mode]}</div>
                          {panelError && <Alert variant="danger">{panelError}</Alert>}

                          {(panel.mode === "create" || panel.mode === "username") && (
                            <Field label="نام کاربری (انگلیسی)" required>
                              <Input
                                dir="ltr"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="coach.ali"
                                autoComplete="off"
                              />
                            </Field>
                          )}

                          {(panel.mode === "create" || panel.mode === "password") && (
                            <Field label="رمز عبور (حداقل ۸ کاراکتر)" required>
                              <div className="flex gap-2">
                                <Input
                                  dir="ltr"
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  autoComplete="new-password"
                                />
                                <Button variant="ghost" onClick={() => setPassword(generatePassword())}>
                                  <Wand2 size={15} /> تولید رمز
                                </Button>
                              </div>
                            </Field>
                          )}

                          <div className="flex gap-2">
                            <Button onClick={() => submit(a)} loading={saving}>ذخیره</Button>
                            <Button variant="ghost" onClick={closePanel}>انصراف</Button>
                          </div>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
