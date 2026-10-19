"use client";

import { useRouter } from "next/navigation";
import MemberActions from "./memberActions";


export default function MemberActionsWrapper({ member, showLabel = false }) {
  const router = useRouter();

  const refreshMembers = () => {
    router.refresh(); // رفرش صفحه بعد از ویرایش یا حذف
  };

  return <MemberActions member={member} refreshMembers={refreshMembers} showLabel={showLabel} />;
}
