import type { Product } from "./store";

// Imported from "Corporate Gifting Data – Corporate Stock.pdf" (Inventory & Stock List, 20 Nov 2026).
// The list has no prices, so every product starts at ₹0 and cannot be billed or quoted
// until an admin sets its price under Products → Edit / Stocks → Edit price.
// SKUs are placeholders (the list has none) — rename them under Products → Edit.

type Meta = { srNo?: number; category?: string; variant?: string; status?: string; notes?: string; section?: string };

const item = (id: string, name: string, sku: string, stock: number, meta: Meta, min = 5): Product => ({
  id, name, sku, price: 0, cost: 0, stock, min, ...meta,
});

export const MAIN = "Main list";
export const S1 = "10 Sets - Section I";
export const S2 = "5 Sets - Section II";

const CORP = "Corporate Gifting & Sets";
const STAT = "Statues & Decor";
const STAT_ST = "Stationery, Books & Bags";
const FOOD = "Food & Kalgidhar Products";
const IDOLS = "Idols";

const main = (srNo: number, category: string, name: string, variant: string, stock: number, status = "In Stock", notes?: string) =>
  item(`inv-${String(srNo).padStart(2, "0")}`, name, `STK-${String(srNo).padStart(3, "0")}`, stock,
    { srNo, category, variant, status, notes, section: MAIN });

// Section I — 25 idols, 10 each (Sr. 24–48)
const SECTION_1 = [
  "Budha", "Sai Baba", "Annapurneshwari", "Horse", "Bene Krishna", "Om Ganesh", "Idhigunji Ganesh",
  "Blessing Ganesh", "Radha Krishna", "Elephant", "Sankataharna Ganesh", "Saraswathi", "Lakshmi",
  "Standing Krishna", "Murugham Sitting", "Murugham Standing", "Dattatreya", "Vastu Turtle",
  "Moon Ganesha", "Baby Ganesha", "Musical Ganesha", "Kelera Ganesha", "Kamadhenu", "Dhalthatto Ganesh",
  "Vidhya Ganesha",
];

// Section II — 5 each (Sr. 49–71)
const SECTION_2 = [
  "Panchamukhi Ganesha", "Blessing Hanuman", "Panchamukhi Hanuman", "Sanjeevani Hanuman", "Abhaya Hanuman",
  "Baby Krishna", "Rama", "Laxmi Narayan", "Laxmi Ganesha", "Garadha Vahana", "Kadle Kalu Ganesha",
  "Gopala Krishna", "Meditation Shiva", "Dancing Shiva", "Mumb... Ganesha", "Rat", "King Rat", "Lion",
  "Durga Maa", "Vishnu", "Ranganathan", "Chamunde Shwari", "Shiva Lingam",
];

export const SEED_PRODUCTS: Product[] = [
  main(1, CORP, "Cube", "Standard", 29),
  main(2, STAT, "Photoframe", "Standard", 3),
  main(3, STAT, "Glass Bowl", "Standard", 4),
  main(4, STAT, "Glass Fish Bowl", "Standard", 1),
  main(5, CORP, "Bombay Shaving Box", "Main Stock", 31),
  main(6, CORP, "Bombay Shaving Box", "Personal Handover", 3, "Personal Handover"),
  main(7, CORP, "Bombay Shaving Box", "Courier", 3, "Courier"),
  main(8, STAT, "Royal Enfield Bike", "Model / Gift", 4),
  main(9, STAT, "Tortoise", "Standard", 1),
  main(10, STAT, "Shankh (Shell)", "Standard", 2),
  main(11, CORP, "Tenaro Gifting Set", "Full Set", 78),
  main(12, CORP, "Tenaro Gifting Set", "Incomplete Set", 8, "Incomplete", "Contains 8 Pens & 8 Keychains"),
  main(13, STAT, "Mahadev Statue", "Standard", 1),
  main(14, STAT, "Chhatrapati Shivaji Maharaj Statue", "Large", 1),
  main(15, STAT, "Chhatrapati Shivaji Maharaj Statue", "Small", 1),
  main(16, STAT, "Sant Tukaram Maharaj Statue", "Standard", 1),
  main(17, CORP, "Pop Socket", "Core Axis & Akaya", 245),
  main(18, STAT_ST, "Basket Bag", "Standard", 1),
  main(19, "Brochures & Print Material", "Dehu DE & S Brochure", "Batch 1", 43),
  main(20, CORP, "Core Axis Gifting Dairy Set", "White", 26),
  main(21, STAT_ST, "Wisemonk Journals & Planner Dairy", "Standard", 1),
  main(22, STAT_ST, "Visitor Dairy", "Standard", 2),
  main(23, STAT_ST, "Leumia For Him & Her Dairy", "Standard", 2),
  main(24, STAT_ST, "Thirukkural Book", "Standard", 1),
  main(25, FOOD, "Kalgidhar Makhana Bottles", "Large", 5),
  main(26, FOOD, "Kalgidhar Makhana Bottles", "Small", 4),
  main(27, FOOD, "Kalgidhar Laddu Box", "Standard", 3),
  main(28, CORP, "Gifting Hamper Box", "Standard", 1),
  main(29, FOOD, "Dry Fruit Mithai Box", "Standard", 3),
  main(30, STAT, "Ship", "Standard", 1),
  // Row 31: the PDF puts "Scizor Foldable Handbag & Jota Handbag" in the Category column.
  main(31, "Scizor Foldable Handbag & Jota Handbag", "Basket Bag", "Standard", 2),

  ...SECTION_1.map((name, n) =>
    item(`idol-s1-${n + 1}`, name, `IDL-S1-${String(n + 1).padStart(2, "0")}`, 10,
      { srNo: 24 + n, category: IDOLS, variant: "Standard", status: "In Stock", section: S1 }, 2),
  ),

  ...SECTION_2.map((name, n) =>
    item(`idol-s2-${n + 1}`, name, `IDL-S2-${String(n + 1).padStart(2, "0")}`, 5,
      { srNo: 49 + n, category: IDOLS, variant: "Standard", status: "In Stock", section: S2 }, 2),
  ),

  item("cal-2027", "Calendar 2027", "STK-032", 1,
    { srNo: 72, category: STAT_ST, variant: "Standard", status: "In Stock", section: S2 }, 2),
];
