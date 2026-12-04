import type { DisputeReason, DisputeStatus, InvoiceStatus, PreferredLanguage, PromiseStatus, ShopStatus } from '../models/index.js';
import { parseIsoDate } from '../utils/finance.js';

export interface SeedShop {
  shopCode: string;
  name: string;
  ownerName: string;
  city: string;
  area: string;
  phone: string;
  creditLimit: number;
  creditDays: number;
  preferredLanguage: PreferredLanguage;
  status: ShopStatus;
}

export interface SeedInvoice {
  invoiceNumber: string;
  shopCode: string;
  issueDate: Date;
  dueDate: Date;
  totalAmount: number;
  paidAmount: number;
  status: InvoiceStatus;
  items: Array<{ sku: string; name: string; qty: number; unitPrice: number; total: number }>;
  notes?: string;
}

export interface SeedMessage {
  shopCode: string;
  direction: 'inbound' | 'outbound';
  sender: 'shop' | 'agent' | 'owner';
  text: string;
  timestamp: Date;
}

export interface SeedPromise {
  shopCode: string;
  invoiceNumber?: string;
  promisedAmount: number;
  promisedDate: Date;
  status: PromiseStatus;
  notes?: string;
}

export interface SeedDispute {
  shopCode: string;
  invoiceNumber?: string;
  reason: DisputeReason;
  description: string;
  disputedAmount?: number;
  status: DisputeStatus;
}

export const SIMULATED_TODAY_STR = '2026-12-04';

export const SEED_SHOPS: SeedShop[] = [
  {
    shopCode: 'SHP-001',
    name: 'Sharma Kirana Store',
    ownerName: 'Rajesh Sharma',
    city: 'Jaipur',
    area: 'Vaishali Nagar',
    phone: '+91-90000-00001',
    creditLimit: 50000,
    creditDays: 15,
    preferredLanguage: 'hinglish',
    status: 'active',
  },
  {
    shopCode: 'SHP-002',
    name: 'Gupta General Mart',
    ownerName: 'Suresh Gupta',
    city: 'Delhi',
    area: 'Rohini Sector 7',
    phone: '+91-90000-00002',
    creditLimit: 75000,
    creditDays: 21,
    preferredLanguage: 'hinglish',
    status: 'active',
  },
  {
    shopCode: 'SHP-003',
    name: 'Patel Provision Stores',
    ownerName: 'Mahesh Patel',
    city: 'Ahmedabad',
    area: 'Navrangpura',
    phone: '+91-90000-00003',
    creditLimit: 60000,
    creditDays: 30,
    preferredLanguage: 'english',
    status: 'active',
  },
  {
    shopCode: 'SHP-004',
    name: 'Khan Supermart',
    ownerName: 'Imran Khan',
    city: 'Lucknow',
    area: 'Gomti Nagar',
    phone: '+91-90000-00004',
    creditLimit: 40000,
    creditDays: 15,
    preferredLanguage: 'hinglish',
    status: 'active',
  },
  {
    shopCode: 'SHP-005',
    name: 'Verma Traders',
    ownerName: 'Anil Verma',
    city: 'Kanpur',
    area: 'Swaroop Nagar',
    phone: '+91-90000-00005',
    creditLimit: 80000,
    creditDays: 21,
    preferredLanguage: 'hindi',
    status: 'active',
  },
  {
    shopCode: 'SHP-006',
    name: 'Joshi Bhojanalay & Mart',
    ownerName: 'Prakash Joshi',
    city: 'Pune',
    area: 'Kothrud',
    phone: '+91-90000-00006',
    creditLimit: 45000,
    creditDays: 15,
    preferredLanguage: 'hinglish',
    status: 'active',
  },
  {
    shopCode: 'SHP-007',
    name: 'Singhania Stores',
    ownerName: 'Vikram Singhania',
    city: 'Indore',
    area: 'Vijay Nagar',
    phone: '+91-90000-00007',
    creditLimit: 100000,
    creditDays: 30,
    preferredLanguage: 'english',
    status: 'active',
  },
  {
    shopCode: 'SHP-008',
    name: 'Reddy Cash & Carry',
    ownerName: 'Srinivas Reddy',
    city: 'Hyderabad',
    area: 'Madhapur',
    phone: '+91-90000-00008',
    creditLimit: 90000,
    creditDays: 21,
    preferredLanguage: 'english',
    status: 'active',
  },
  {
    shopCode: 'SHP-009',
    name: 'Kulkarni Mart',
    ownerName: 'Milind Kulkarni',
    city: 'Nagpur',
    area: 'Dharampeth',
    phone: '+91-90000-00009',
    creditLimit: 35000,
    creditDays: 15,
    preferredLanguage: 'hinglish',
    status: 'paused',
  },
  {
    shopCode: 'SHP-010',
    name: 'Aggarwal Brothers',
    ownerName: 'Deepak Aggarwal',
    city: 'Noida',
    area: 'Sector 18',
    phone: '+91-90000-00010',
    creditLimit: 65000,
    creditDays: 21,
    preferredLanguage: 'hinglish',
    status: 'active',
  },
];

function item(sku: string, name: string, qty: number, unitPrice: number) {
  return { sku, name, qty, unitPrice, total: qty * unitPrice };
}

export const SEED_INVOICES: SeedInvoice[] = [
  // SHP-001 (Sharma Kirana Store)
  {
    invoiceNumber: 'INV-2026-001',
    shopCode: 'SHP-001',
    issueDate: parseIsoDate('2026-10-15'),
    dueDate: parseIsoDate('2026-10-30'),
    totalAmount: 12000,
    paidAmount: 12000,
    status: 'paid',
    items: [item('SKU-ATTA-10', 'Aashirvaad Atta 10kg', 20, 400), item('SKU-OIL-1L', 'Fortune Refined Oil 1L', 25, 160)],
  },
  {
    invoiceNumber: 'INV-2026-002',
    shopCode: 'SHP-001',
    issueDate: parseIsoDate('2026-11-05'),
    dueDate: parseIsoDate('2026-11-20'),
    totalAmount: 14500,
    paidAmount: 5000,
    status: 'partial',
    items: [item('SKU-RICE-25', 'India Gate Basmati 25kg', 5, 2100), item('SKU-DAL-1', 'Toor Dal 1kg', 25, 160)],
    notes: '5000 UPI received on Nov 25',
  },
  {
    invoiceNumber: 'INV-2026-003',
    shopCode: 'SHP-001',
    issueDate: parseIsoDate('2026-11-25'),
    dueDate: parseIsoDate('2026-12-10'),
    totalAmount: 8200,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-TEA-500', 'Tata Tea Gold 500g', 20, 260), item('SKU-BISC-CTN', 'Parle-G Carton', 10, 300)],
  },

  // SHP-002 (Gupta General Mart)
  {
    invoiceNumber: 'INV-2026-004',
    shopCode: 'SHP-002',
    issueDate: parseIsoDate('2026-10-10'),
    dueDate: parseIsoDate('2026-10-31'),
    totalAmount: 18000,
    paidAmount: 18000,
    status: 'paid',
    items: [item('SKU-OIL-5L', 'Dhara Mustard Oil 5L', 20, 900)],
  },
  {
    invoiceNumber: 'INV-2026-005',
    shopCode: 'SHP-002',
    issueDate: parseIsoDate('2026-11-02'),
    dueDate: parseIsoDate('2026-11-23'),
    totalAmount: 22000,
    paidAmount: 0,
    status: 'disputed',
    items: [item('SKU-DET-4', 'Surf Excel 4kg', 25, 640), item('SKU-SOAP-CTN', 'Lifebuoy Carton', 10, 600)],
    notes: 'Shop reported 4 damaged detergent packs',
  },
  {
    invoiceNumber: 'INV-2026-006',
    shopCode: 'SHP-002',
    issueDate: parseIsoDate('2026-11-20'),
    dueDate: parseIsoDate('2026-12-11'),
    totalAmount: 11500,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-ATTA-10', 'Aashirvaad Atta 10kg', 25, 460)],
  },

  // SHP-003 (Patel Provision Stores)
  {
    invoiceNumber: 'INV-2026-007',
    shopCode: 'SHP-003',
    issueDate: parseIsoDate('2026-10-01'),
    dueDate: parseIsoDate('2026-10-31'),
    totalAmount: 24000,
    paidAmount: 24000,
    status: 'paid',
    items: [item('SKU-GHEE-1L', 'Amul Ghee 1L', 40, 600)],
  },
  {
    invoiceNumber: 'INV-2026-008',
    shopCode: 'SHP-003',
    issueDate: parseIsoDate('2026-10-28'),
    dueDate: parseIsoDate('2026-11-27'),
    totalAmount: 16000,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-RICE-25', 'India Gate Basmati 25kg', 8, 2000)],
  },
  {
    invoiceNumber: 'INV-2026-009',
    shopCode: 'SHP-003',
    issueDate: parseIsoDate('2026-11-18'),
    dueDate: parseIsoDate('2026-12-18'),
    totalAmount: 9500,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-DAL-1', 'Moong Dal 1kg', 50, 190)],
  },

  // SHP-004 (Khan Supermart)
  {
    invoiceNumber: 'INV-2026-010',
    shopCode: 'SHP-004',
    issueDate: parseIsoDate('2026-10-12'),
    dueDate: parseIsoDate('2026-10-27'),
    totalAmount: 10500,
    paidAmount: 10500,
    status: 'paid',
    items: [item('SKU-SUGAR-50', 'Refined Sugar 50kg', 5, 2100)],
  },
  {
    invoiceNumber: 'INV-2026-011',
    shopCode: 'SHP-004',
    issueDate: parseIsoDate('2026-11-10'),
    dueDate: parseIsoDate('2026-11-25'),
    totalAmount: 15000,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-OIL-1L', 'Fortune Refined Oil 1L', 60, 150), item('SKU-TEA-500', 'Taj Mahal Tea 500g', 20, 300)],
  },
  {
    invoiceNumber: 'INV-2026-012',
    shopCode: 'SHP-004',
    issueDate: parseIsoDate('2026-11-28'),
    dueDate: parseIsoDate('2026-12-13'),
    totalAmount: 7200,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-BISC-CTN', 'Britannia Good Day Carton', 12, 600)],
  },

  // SHP-005 (Verma Traders)
  {
    invoiceNumber: 'INV-2026-013',
    shopCode: 'SHP-005',
    issueDate: parseIsoDate('2026-10-05'),
    dueDate: parseIsoDate('2026-10-26'),
    totalAmount: 28000,
    paidAmount: 28000,
    status: 'paid',
    items: [item('SKU-ATTA-10', 'Fortune Chakki Atta 10kg', 70, 400)],
  },
  {
    invoiceNumber: 'INV-2026-014',
    shopCode: 'SHP-005',
    issueDate: parseIsoDate('2026-11-01'),
    dueDate: parseIsoDate('2026-11-22'),
    totalAmount: 19500,
    paidAmount: 10000,
    status: 'partial',
    items: [item('SKU-GHEE-1L', 'Patanjali Cow Ghee 1L', 30, 650)],
  },
  {
    invoiceNumber: 'INV-2026-015',
    shopCode: 'SHP-005',
    issueDate: parseIsoDate('2026-11-16'),
    dueDate: parseIsoDate('2026-12-07'),
    totalAmount: 13400,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-DAL-1', 'Chana Dal 1kg', 100, 134)],
  },

  // SHP-006 (Joshi Bhojanalay & Mart)
  {
    invoiceNumber: 'INV-2026-016',
    shopCode: 'SHP-006',
    issueDate: parseIsoDate('2026-10-18'),
    dueDate: parseIsoDate('2026-11-02'),
    totalAmount: 11200,
    paidAmount: 11200,
    status: 'paid',
    items: [item('SKU-OIL-5L', 'Gemini Sunflower Oil 5L', 14, 800)],
  },
  {
    invoiceNumber: 'INV-2026-017',
    shopCode: 'SHP-006',
    issueDate: parseIsoDate('2026-11-12'),
    dueDate: parseIsoDate('2026-11-27'),
    totalAmount: 13800,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-RICE-25', 'Kolam Rice 25kg', 6, 1800), item('SKU-SPICE-1', 'Everest Haldi 1kg', 10, 300)],
  },
  {
    invoiceNumber: 'INV-2026-018',
    shopCode: 'SHP-006',
    issueDate: parseIsoDate('2026-11-29'),
    dueDate: parseIsoDate('2026-12-14'),
    totalAmount: 6400,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-SALT-1', 'Tata Salt 1kg', 200, 32)],
  },

  // SHP-007 (Singhania Stores)
  {
    invoiceNumber: 'INV-2026-019',
    shopCode: 'SHP-007',
    issueDate: parseIsoDate('2026-10-08'),
    dueDate: parseIsoDate('2026-11-07'),
    totalAmount: 35000,
    paidAmount: 35000,
    status: 'paid',
    items: [item('SKU-GHEE-1L', 'Amul Ghee 1L', 50, 600), item('SKU-TEA-500', 'Tata Tea Gold 500g', 20, 250)],
  },
  {
    invoiceNumber: 'INV-2026-020',
    shopCode: 'SHP-007',
    issueDate: parseIsoDate('2026-11-03'),
    dueDate: parseIsoDate('2026-12-03'),
    totalAmount: 27500,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-DET-4', 'Ariel Matic 4kg', 25, 860), item('SKU-SOAP-CTN', 'Dove Carton', 5, 1200)],
  },
  {
    invoiceNumber: 'INV-2026-021',
    shopCode: 'SHP-007',
    issueDate: parseIsoDate('2026-11-24'),
    dueDate: parseIsoDate('2026-12-24'),
    totalAmount: 19000,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-RICE-25', 'Daawat Basmati 25kg', 10, 1900)],
  },

  // SHP-008 (Reddy Cash & Carry)
  {
    invoiceNumber: 'INV-2026-022',
    shopCode: 'SHP-008',
    issueDate: parseIsoDate('2026-10-14'),
    dueDate: parseIsoDate('2026-11-04'),
    totalAmount: 26000,
    paidAmount: 26000,
    status: 'paid',
    items: [item('SKU-OIL-5L', 'Freedom Sunflower Oil 5L', 32, 812.5)],
  },
  {
    invoiceNumber: 'INV-2026-023',
    shopCode: 'SHP-008',
    issueDate: parseIsoDate('2026-11-06'),
    dueDate: parseIsoDate('2026-11-27'),
    totalAmount: 31000,
    paidAmount: 15000,
    status: 'partial',
    items: [item('SKU-COFFEE-200', 'Bru Instant 200g', 50, 420), item('SKU-TEA-500', 'Red Label 500g', 40, 250)],
  },
  {
    invoiceNumber: 'INV-2026-024',
    shopCode: 'SHP-008',
    issueDate: parseIsoDate('2026-11-22'),
    dueDate: parseIsoDate('2026-12-13'),
    totalAmount: 14200,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-ATTA-10', 'Pillsbury Atta 10kg', 35, 405.71)],
  },

  // SHP-009 (Kulkarni Mart - paused due to repeated broken promises)
  {
    invoiceNumber: 'INV-2026-025',
    shopCode: 'SHP-009',
    issueDate: parseIsoDate('2026-10-02'),
    dueDate: parseIsoDate('2026-10-17'),
    totalAmount: 14000,
    paidAmount: 4000,
    status: 'partial',
    items: [item('SKU-SUGAR-50', 'Sugar 50kg', 7, 2000)],
  },
  {
    invoiceNumber: 'INV-2026-026',
    shopCode: 'SHP-009',
    issueDate: parseIsoDate('2026-10-25'),
    dueDate: parseIsoDate('2026-11-09'),
    totalAmount: 16500,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-OIL-1L', 'Saffola Gold 1L', 55, 300)],
  },
  {
    invoiceNumber: 'INV-2026-027',
    shopCode: 'SHP-009',
    issueDate: parseIsoDate('2026-11-05'),
    dueDate: parseIsoDate('2026-11-20'),
    totalAmount: 8900,
    paidAmount: 0,
    status: 'disputed',
    items: [item('SKU-BISC-CTN', 'Sunfeast Dark Fantasy Carton', 10, 890)],
    notes: 'Shop claimed short supply of 2 cartons',
  },

  // SHP-010 (Aggarwal Brothers)
  {
    invoiceNumber: 'INV-2026-028',
    shopCode: 'SHP-010',
    issueDate: parseIsoDate('2026-10-20'),
    dueDate: parseIsoDate('2026-11-10'),
    totalAmount: 21000,
    paidAmount: 21000,
    status: 'paid',
    items: [item('SKU-ATTA-10', 'Aashirvaad Atta 10kg', 50, 420)],
  },
  {
    invoiceNumber: 'INV-2026-029',
    shopCode: 'SHP-010',
    issueDate: parseIsoDate('2026-11-11'),
    dueDate: parseIsoDate('2026-12-02'),
    totalAmount: 17500,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-RICE-25', 'Fortune Biryani Rice 25kg', 7, 2500)],
  },
  {
    invoiceNumber: 'INV-2026-030',
    shopCode: 'SHP-010',
    issueDate: parseIsoDate('2026-11-26'),
    dueDate: parseIsoDate('2026-12-17'),
    totalAmount: 12600,
    paidAmount: 0,
    status: 'open',
    items: [item('SKU-DET-4', 'Tide Plus 4kg', 21, 600)],
  },
];

export const SEED_MESSAGES: SeedMessage[] = [
  // SHP-001
  {
    shopCode: 'SHP-001',
    direction: 'outbound',
    sender: 'agent',
    text: 'Namaste Rajesh ji, INV-2026-002 ka ₹9,500 balance 20 Nov se pending hai. Kab tak bhej payenge?',
    timestamp: new Date('2026-11-24T10:30:00Z'),
  },
  {
    shopCode: 'SHP-001',
    direction: 'inbound',
    sender: 'shop',
    text: 'Bhai abhi 5000 UPI kar raha hu, baaki 4500 next week Monday tak pakka bhej dunga.',
    timestamp: new Date('2026-11-25T11:15:00Z'),
  },
  {
    shopCode: 'SHP-001',
    direction: 'outbound',
    sender: 'agent',
    text: 'Dhanyavaad Rajesh ji, ₹5,000 mil gaye. Baaki ₹4,500 Monday tak note kar liya hai.',
    timestamp: new Date('2026-11-25T11:20:00Z'),
  },

  // SHP-002
  {
    shopCode: 'SHP-002',
    direction: 'outbound',
    sender: 'agent',
    text: 'Namaste Suresh ji, INV-2026-005 (₹22,000) ka due date 23 Nov tha. Payment update batayein.',
    timestamp: new Date('2026-11-26T09:45:00Z'),
  },
  {
    shopCode: 'SHP-002',
    direction: 'inbound',
    sender: 'shop',
    text: 'Bhai Surf Excel ke 4 packet phate hue nikle the delivery mein, pehle uska credit note do tab payment karunga.',
    timestamp: new Date('2026-11-26T14:10:00Z'),
  },

  // SHP-003
  {
    shopCode: 'SHP-003',
    direction: 'outbound',
    sender: 'agent',
    text: 'Hello Mahesh ji, reminder for INV-2026-008 (₹16,000) due on 27 Nov. Please share payment status.',
    timestamp: new Date('2026-11-29T10:00:00Z'),
  },
  {
    shopCode: 'SHP-003',
    direction: 'inbound',
    sender: 'shop',
    text: 'Will clear full ₹16,000 by Friday 5th Dec via NEFT.',
    timestamp: new Date('2026-11-30T09:20:00Z'),
  },

  // SHP-004
  {
    shopCode: 'SHP-004',
    direction: 'outbound',
    sender: 'agent',
    text: 'Namaste Imran ji, INV-2026-011 ka ₹15,000 due hai 25 Nov se. Please update.',
    timestamp: new Date('2026-11-28T11:00:00Z'),
  },
  {
    shopCode: 'SHP-004',
    direction: 'inbound',
    sender: 'shop',
    text: 'Bhai market thoda slow hai, 2 tarikh tak 10000 bhej dunga.',
    timestamp: new Date('2026-11-28T16:40:00Z'),
  },

  // SHP-005
  {
    shopCode: 'SHP-005',
    direction: 'outbound',
    sender: 'agent',
    text: 'नमस्ते अनिल जी, INV-2026-014 के ₹9,500 बकाया हैं। कृपया भुगतान की तिथि बताएं।',
    timestamp: new Date('2026-11-27T10:15:00Z'),
  },
  {
    shopCode: 'SHP-005',
    direction: 'inbound',
    sender: 'shop',
    text: 'जी 10000 भेज दिए थे, बाकी 9500 अगले हफ्ते दे दूंगा।',
    timestamp: new Date('2026-11-27T13:30:00Z'),
  },

  // SHP-006
  {
    shopCode: 'SHP-006',
    direction: 'outbound',
    sender: 'agent',
    text: 'Namaste Prakash ji, INV-2026-017 (₹13,800) 27 Nov ko due tha. Kab tak payment hoga?',
    timestamp: new Date('2026-12-01T10:00:00Z'),
  },
  {
    shopCode: 'SHP-006',
    direction: 'inbound',
    sender: 'shop',
    text: 'Kal sham tak check karta hu bhai, abhi cash counter pe nahi hai.',
    timestamp: new Date('2026-12-01T15:00:00Z'),
  },

  // SHP-007
  {
    shopCode: 'SHP-007',
    direction: 'outbound',
    sender: 'agent',
    text: 'Hello Vikram ji, INV-2026-020 for ₹27,500 is due today (3 Dec). Kindly process payment.',
    timestamp: new Date('2026-12-03T09:30:00Z'),
  },

  // SHP-008
  {
    shopCode: 'SHP-008',
    direction: 'outbound',
    sender: 'agent',
    text: 'Hello Srinivas ji, thank you for ₹15,000 towards INV-2026-023. Balance ₹16,000 is pending since 27 Nov.',
    timestamp: new Date('2026-11-30T11:00:00Z'),
  },
  {
    shopCode: 'SHP-008',
    direction: 'inbound',
    sender: 'shop',
    text: 'Yes, will transfer the remaining ₹16,000 on 6th December.',
    timestamp: new Date('2026-11-30T14:20:00Z'),
  },

  // SHP-009
  {
    shopCode: 'SHP-009',
    direction: 'outbound',
    sender: 'agent',
    text: 'Namaste Milind ji, aapke 2 invoices overdue hain aur pichla promise bhi miss hua. New orders temporarily hold pe hain.',
    timestamp: new Date('2026-11-22T10:00:00Z'),
  },
  {
    shopCode: 'SHP-009',
    direction: 'inbound',
    sender: 'shop',
    text: 'Bhai 2 carton Dark Fantasy kam aaya tha INV-2026-027 mein, aur baaki hisab hafta bhar mein clear karta hu.',
    timestamp: new Date('2026-11-23T12:15:00Z'),
  },

  // SHP-010
  {
    shopCode: 'SHP-010',
    direction: 'outbound',
    sender: 'agent',
    text: 'Namaste Deepak ji, INV-2026-029 (₹17,500) 2 Dec ko due tha. Please payment schedule batayein.',
    timestamp: new Date('2026-12-03T10:45:00Z'),
  },
  {
    shopCode: 'SHP-010',
    direction: 'inbound',
    sender: 'shop',
    text: 'Bhai Monday ko 8000 bhej dunga, baaki next week.',
    timestamp: new Date('2026-12-03T17:00:00Z'),
  },
];

export const SEED_PROMISES: SeedPromise[] = [
  {
    shopCode: 'SHP-001',
    invoiceNumber: 'INV-2026-002',
    promisedAmount: 4500,
    promisedDate: parseIsoDate('2026-12-07'),
    status: 'pending',
    notes: 'Promised remaining 4500 by Monday Dec 7',
  },
  {
    shopCode: 'SHP-003',
    invoiceNumber: 'INV-2026-008',
    promisedAmount: 16000,
    promisedDate: parseIsoDate('2026-12-05'),
    status: 'pending',
    notes: 'Promised full NEFT by Friday Dec 5',
  },
  {
    shopCode: 'SHP-004',
    invoiceNumber: 'INV-2026-011',
    promisedAmount: 10000,
    promisedDate: parseIsoDate('2026-12-02'),
    status: 'broken',
    notes: 'Promised 10000 by Dec 2; no payment received as of Dec 4',
  },
  {
    shopCode: 'SHP-008',
    invoiceNumber: 'INV-2026-023',
    promisedAmount: 16000,
    promisedDate: parseIsoDate('2026-12-06'),
    status: 'pending',
    notes: 'Promised remaining 16000 on Dec 6',
  },
  {
    shopCode: 'SHP-010',
    invoiceNumber: 'INV-2026-029',
    promisedAmount: 8000,
    promisedDate: parseIsoDate('2026-12-07'),
    status: 'pending',
    notes: 'Promised 8000 on Monday Dec 7',
  },
];

export const SEED_DISPUTES: SeedDispute[] = [
  {
    shopCode: 'SHP-002',
    invoiceNumber: 'INV-2026-005',
    reason: 'damaged_goods',
    description: '4 packs of Surf Excel 4kg arrived torn/damaged during delivery.',
    disputedAmount: 2560,
    status: 'open',
  },
  {
    shopCode: 'SHP-009',
    invoiceNumber: 'INV-2026-027',
    reason: 'short_supply',
    description: 'Shop reported 2 cartons of Sunfeast Dark Fantasy short in delivery.',
    disputedAmount: 1780,
    status: 'under_review',
  },
];
