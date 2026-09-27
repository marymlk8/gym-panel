const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const nutritionFoods = [
  // =========================
  // PROTEIN / MEAT
  // =========================

  {
    name: "سینه مرغ",
    category: "MEAT",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "ران مرغ",
    category: "MEAT",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "گوشت گوساله",
    category: "MEAT",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "گوشت قرمز کم‌چرب",
    category: "MEAT",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "کباب کوبیده",
    category: "MEAT",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "جوجه کباب",
    category: "MEAT",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },

  // =========================
  // EGGS
  // =========================

  {
    name: "تخم مرغ",
    category: "EGGS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 50,
  },
  {
    name: "سفیده تخم مرغ",
    category: "EGGS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 30,
  },

  // =========================
  // SEAFOOD
  // =========================

  {
    name: "ماهی",
    category: "SEAFOOD",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "تن ماهی",
    category: "SEAFOOD",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "میگو",
    category: "SEAFOOD",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },

  // =========================
  // GRAINS
  // =========================

  {
    name: "برنج پخته",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 15,
  },
  {
    name: "برنج قهوه‌ای پخته",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 15,
  },
  {
    name: "نان سنگک",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 30,
  },
  {
    name: "نان سبوس‌دار",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 30,
  },
  {
    name: "نان تست سبوس‌دار",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 25,
  },
  {
    name: "سیب‌زمینی آب‌پز",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 150,
  },
  {
    name: "سیب‌زمینی شیرین",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "جو دوسر",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 10,
  },
  {
    name: "جو پرک",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 10,
  },
  {
    name: "ماکارونی پخته",
    category: "GRAINS",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },

  // =========================
  // LEGUMES
  // =========================

  {
    name: "عدس پخته",
    category: "LEGUMES",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 15,
  },
  {
    name: "لوبیا قرمز پخته",
    category: "LEGUMES",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 15,
  },
  {
    name: "نخود پخته",
    category: "LEGUMES",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 15,
  },

  // =========================
  // DAIRY
  // =========================

  {
    name: "شیر کم‌چرب",
    category: "DAIRY",
    baseUnit: "ML",
    servingUnit: "GLASS",
    servingBaseAmount: 250,
  },
  {
    name: "شیر بدون چربی",
    category: "DAIRY",
    baseUnit: "ML",
    servingUnit: "GLASS",
    servingBaseAmount: 250,
  },
  {
    name: "ماست کم‌چرب",
    category: "DAIRY",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "ماست یونانی",
    category: "DAIRY",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "پنیر کم‌چرب",
    category: "DAIRY",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 30,
  },
  {
    name: "دوغ کم‌نمک",
    category: "DAIRY",
    baseUnit: "ML",
    servingUnit: "GLASS",
    servingBaseAmount: 250,
  },

  // =========================
  // NUTS & SEEDS
  // =========================

  {
    name: "بادام",
    category: "NUTS_SEEDS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 1.2,
  },
  {
    name: "گردو",
    category: "NUTS_SEEDS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 4,
  },
  {
    name: "پسته",
    category: "NUTS_SEEDS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 1,
  },
  {
    name: "فندق",
    category: "NUTS_SEEDS",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 1.2,
  },
  {
    name: "کره بادام زمینی",
    category: "NUTS_SEEDS",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 16,
  },
  {
    name: "تخمه آفتابگردان",
    category: "NUTS_SEEDS",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 9,
  },

  // =========================
  // FRUITS
  // =========================

  {
    name: "موز",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 120,
  },
  {
    name: "سیب",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 180,
  },
  {
    name: "پرتقال",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 150,
  },
  {
    name: "کیوی",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 75,
  },
  {
    name: "توت فرنگی",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 15,
  },
  {
    name: "هلو",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 150,
  },
  {
    name: "آووکادو",
    category: "FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 150,
  },

  // =========================
  // DRIED FRUIT
  // =========================

  {
    name: "خرما",
    category: "DRIED_FRUIT",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 8,
  },
  {
    name: "کشمش",
    category: "DRIED_FRUIT",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 10,
  },

  // =========================
  // VEGETABLES
  // =========================

  {
    name: "خیار",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "گوجه فرنگی",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 120,
  },
  {
    name: "کاهو",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "اسفناج",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "بروکلی",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "هویج",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 60,
  },
  {
    name: "کدو",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "فلفل دلمه‌ای",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "PIECE",
    servingBaseAmount: 120,
  },
  {
    name: "قارچ",
    category: "VEGETABLE",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },

  // =========================
  // FAT / OIL
  // =========================

  {
    name: "روغن زیتون",
    category: "FAT_OIL",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 14,
  },

  // =========================
  // BEVERAGE
  // =========================

  {
    name: "چای",
    category: "BEVERAGE",
    baseUnit: "ML",
    servingUnit: "GLASS",
    servingBaseAmount: 250,
  },

  // =========================
  // SWEET
  // =========================

  {
    name: "عسل",
    category: "SWEET",
    baseUnit: "GRAM",
    servingUnit: "TABLESPOON",
    servingBaseAmount: 21,
  },

  // =========================
  // DISHES / IRANIAN FOODS
  // =========================

  {
    name: "خورشت قورمه سبزی",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "خورشت قیمه",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "خورشت بادمجان",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "عدس پلو",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "لوبیا پلو",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "استانبولی پلو",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "کشک بادمجان",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "آبگوشت",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
  {
    name: "املت گوجه",
    category: "DISH",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: 100,
  },
];


// مقادیر تغذیه‌ای مرجع به ازای هر 100 گرم یا 100 میلی‌لیتر واحد پایه.
// این مقادیر اولیه برای شروع بانک هستند و در صورت نیاز می‌توانند بعداً اصلاح شوند.
const nutritionByName = {
  "سینه مرغ": [165, 31, 0, 3.6, 0],
  "ران مرغ": [209, 26, 0, 10.9, 0],
  "گوشت گوساله": [217, 26, 0, 12, 0],
  "گوشت قرمز کم‌چرب": [176, 26, 0, 7.5, 0],
  "کباب کوبیده": [250, 17, 3, 19, 0.5],
  "جوجه کباب": [190, 28, 2, 7, 0],
  "تخم مرغ": [143, 12.6, 0.7, 9.5, 0],
  "سفیده تخم مرغ": [52, 10.9, 0.7, 0.2, 0],
  "ماهی": [150, 22, 0, 6, 0],
  "تن ماهی": [132, 29, 0, 1, 0],
  "میگو": [99, 24, 0.2, 0.3, 0],
  "برنج پخته": [130, 2.7, 28.2, 0.3, 0.4],
  "برنج قهوه‌ای پخته": [123, 2.7, 25.6, 1, 1.6],
  "نان سنگک": [259, 9, 51, 1.5, 3],
  "نان سبوس‌دار": [247, 13, 41, 4.2, 6],
  "نان تست سبوس‌دار": [247, 13, 41, 4.2, 6],
  "سیب‌زمینی آب‌پز": [87, 1.9, 20.1, 0.1, 1.8],
  "سیب‌زمینی شیرین": [86, 1.6, 20.1, 0.1, 3],
  "جو دوسر": [389, 16.9, 66.3, 6.9, 10.6],
  "جو پرک": [379, 13.2, 67.7, 6.5, 10.1],
  "ماکارونی پخته": [158, 5.8, 30.9, 0.9, 1.8],
  "عدس پخته": [116, 9, 20.1, 0.4, 7.9],
  "لوبیا قرمز پخته": [127, 8.7, 22.8, 0.5, 6.4],
  "نخود پخته": [164, 8.9, 27.4, 2.6, 7.6],
  "شیر کم‌چرب": [42, 3.4, 5, 1, 0],
  "شیر بدون چربی": [34, 3.4, 5, 0.1, 0],
  "ماست کم‌چرب": [63, 5.3, 7, 1.6, 0],
  "ماست یونانی": [73, 10, 3.9, 2, 0],
  "پنیر کم‌چرب": [200, 20, 4, 12, 0],
  "دوغ کم‌نمک": [25, 1.5, 2.5, 1, 0],
  "بادام": [579, 21.2, 21.6, 49.9, 12.5],
  "گردو": [654, 15.2, 13.7, 65.2, 6.7],
  "پسته": [562, 20.2, 27.2, 45.3, 10.3],
  "فندق": [628, 15, 16.7, 60.8, 9.7],
  "کره بادام زمینی": [588, 25, 20, 50, 6],
  "تخمه آفتابگردان": [584, 20.8, 20, 51.5, 8.6],
  "موز": [89, 1.1, 22.8, 0.3, 2.6],
  "سیب": [52, 0.3, 13.8, 0.2, 2.4],
  "پرتقال": [47, 0.9, 11.8, 0.1, 2.4],
  "کیوی": [61, 1.1, 14.7, 0.5, 3],
  "توت فرنگی": [32, 0.7, 7.7, 0.3, 2],
  "هلو": [39, 0.9, 9.5, 0.3, 1.5],
  "آووکادو": [160, 2, 8.5, 14.7, 6.7],
  "خرما": [282, 2.5, 75, 0.4, 8],
  "کشمش": [299, 3.1, 79.2, 0.5, 3.7],
  "خیار": [15, 0.7, 3.6, 0.1, 0.5],
  "گوجه فرنگی": [18, 0.9, 3.9, 0.2, 1.2],
  "کاهو": [15, 1.4, 2.9, 0.2, 1.3],
  "اسفناج": [23, 2.9, 3.6, 0.4, 2.2],
  "بروکلی": [35, 2.4, 7.2, 0.4, 3.3],
  "هویج": [41, 0.9, 9.6, 0.2, 2.8],
  "کدو": [17, 1.2, 3.1, 0.3, 1],
  "فلفل دلمه‌ای": [31, 1, 6, 0.3, 2.1],
  "قارچ": [22, 3.1, 3.3, 0.3, 1],
  "روغن زیتون": [884, 0, 0, 100, 0],
  "چای": [1, 0, 0.2, 0, 0],
  "عسل": [304, 0.3, 82.4, 0, 0.2],
  "خورشت قورمه سبزی": [150, 8, 10, 8, 2.5],
  "خورشت قیمه": [165, 8, 14, 8, 2],
  "خورشت بادمجان": [170, 6, 10, 11, 2],
  "عدس پلو": [165, 5, 28, 4, 3],
  "لوبیا پلو": [175, 7, 27, 5, 3],
  "استانبولی پلو": [145, 3, 25, 3.5, 2],
  "کشک بادمجان": [190, 6, 10, 14, 3],
  "آبگوشت": [150, 10, 8, 9, 2],
  "املت گوجه": [120, 7, 5, 8, 1.2],
};

for (const food of nutritionFoods) {
  const values = nutritionByName[food.name];
  if (!values) throw new Error(`Missing nutrition values for: ${food.name}`);
  [food.calories, food.protein, food.carbs, food.fat, food.fiber] = values;
}

async function main() {
  console.log("Starting nutrition foods seed...");

  for (const food of nutritionFoods) {
    await prisma.nutritionFood.upsert({
      where: {
        name: food.name,
      },

      update: {
        category: food.category,
        baseUnit: food.baseUnit,
        servingUnit: food.servingUnit,
        servingBaseAmount: food.servingBaseAmount,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        isActive: true,
        isApproved: true,
      },

      create: {
        name: food.name,
        category: food.category,
        baseUnit: food.baseUnit,
        servingUnit: food.servingUnit,
        servingBaseAmount: food.servingBaseAmount,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        isActive: true,
        isApproved: true,
      },
    });
  }

  console.log(
    `Nutrition foods seeded successfully: ${nutritionFoods.length} items`
  );
}

main()
  .catch((error) => {
    console.error("Nutrition food seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
