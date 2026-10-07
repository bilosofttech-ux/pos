// Central Business Type Configuration & Industry Specific Adaptations
// Supports Pharmacy, General Store, Electronics, Garments, Hardware

export const BUSINESS_TYPES = {
  pharmacy: {
    id: 'pharmacy',
    name: 'Pharmacy & Medical Store',
    shortName: 'Pharmacy ERP',
    icon: 'Pill',
    emoji: '💊',
    color: 'rose',
    tagline: 'Wholesale & Retail Pharmaceutical Management',
    description: 'Complete solution for medical stores, formula generics, batch & expiry tracking, and drug licenses.',
    codePrefix: 'MED',
    defaultCategories: ['All', 'Tablets', 'Syrup', 'Capsules', 'Injections', 'Ointment', 'Drops', 'Sachets', 'Supplements'],
    defaultUnits: ['Box', 'Pack', 'Bottle', 'Vial', 'Ampoule', 'Tube', 'Strip', 'Piece'],
    fieldLabels: {
      itemMasterTitle: 'Medicine Master Catalog, Formulas & Expiry',
      itemName: 'Medicine Product Name',
      subAttribute: 'Generic Formula / Composition',
      brandCompany: 'Manufacturer / Pharma Company',
      secondaryAttr: 'Batch & Expiry Date',
      specField: 'Drug Reg # / Formula',
      unitLabel: 'Packaging Unit',
      priceLabel: 'Trade Price (TP) / Retail (RP)',
    },
    sampleProducts: [
      { id: 'pharm-1', productCode: '1001', name: 'Panadol 500mg Tablets (Box 200)', genericName: 'Paracetamol', brandName: 'Panadol', companyName: 'GSK Pakistan', category: 'Tablets', unit: 'Box', packSize: '20x10', tradePrice: 250.0, retailPrice: 280.0, stockQuantity: 450, batchNo: 'PAN-99', expiryDate: '2028-12-31' },
      { id: 'pharm-2', productCode: '1002', name: 'Augmentin 625mg Tablets (Pack 14)', genericName: 'Co-Amoxiclav', brandName: 'Augmentin', companyName: 'GSK Pakistan', category: 'Tablets', unit: 'Pack', packSize: '14s', tradePrice: 650.0, retailPrice: 720.0, stockQuantity: 120, batchNo: 'AUG-88', expiryDate: '2027-10-15' },
      { id: 'pharm-3', productCode: '1003', name: 'Disprin 300mg Soluble Tablets', genericName: 'Aspirin', brandName: 'Disprin', companyName: 'Reckitt Benckiser', category: 'Tablets', unit: 'Box', packSize: '100s', tradePrice: 120.0, retailPrice: 140.0, stockQuantity: 300, batchNo: 'DSP-12', expiryDate: '2028-05-20' },
      { id: 'pharm-4', productCode: '1004', name: 'Arinac Forte Tablets (10s Strip)', genericName: 'Ibuprofen + Pseudoephedrine', brandName: 'Arinac', companyName: 'Abbott', category: 'Tablets', unit: 'Strip', packSize: '10s', tradePrice: 180.0, retailPrice: 200.0, stockQuantity: 220, batchNo: 'ARN-44', expiryDate: '2027-08-30' },
      { id: 'pharm-5', productCode: '1005', name: 'Rigix 10mg Anti-Allergy Tablets', genericName: 'Cetirizine', brandName: 'Rigix', companyName: 'AGP Pharma', category: 'Tablets', unit: 'Box', packSize: '30s', tradePrice: 150.0, retailPrice: 175.0, stockQuantity: 180, batchNo: 'RGX-01', expiryDate: '2028-11-10' },
      { id: 'pharm-6', productCode: '1006', name: 'Flagyl 400mg Suspension 120ml', genericName: 'Metronidazole', brandName: 'Flagyl', companyName: 'Sanofi', category: 'Syrup', unit: 'Bottle', packSize: '120ml', tradePrice: 110.0, retailPrice: 130.0, stockQuantity: 210, batchNo: 'FLG-55', expiryDate: '2027-12-01' },
      { id: 'pharm-7', productCode: '1007', name: 'Brufen 400mg Pain Relief Tablets', genericName: 'Ibuprofen', brandName: 'Brufen', companyName: 'Abbott', category: 'Tablets', unit: 'Box', packSize: '250s', tradePrice: 195.0, retailPrice: 220.0, stockQuantity: 500, batchNo: 'BRF-77', expiryDate: '2028-09-15' },
      { id: 'pharm-8', productCode: '1008', name: 'Surbex Z Multivitamins (Zinc+B-Complex)', genericName: 'Multivitamins', brandName: 'Surbex', companyName: 'Abbott', category: 'Capsules', unit: 'Bottle', packSize: '30s', tradePrice: 420.0, retailPrice: 480.0, stockQuantity: 160, batchNo: 'SBX-33', expiryDate: '2028-06-30' },
    ]
  },

  general_store: {
    id: 'general_store',
    name: 'General Store & Supermarket',
    shortName: 'General Store ERP',
    icon: 'ShoppingCart',
    emoji: '🛒',
    color: 'emerald',
    tagline: 'Retail FMCG, Groceries, Beverages & Departmental Store',
    description: 'Ideal for kiryana stores, supermarkets, grocery shops with quick barcode scanning & stock alerts.',
    codePrefix: 'GRO',
    defaultCategories: ['All', 'Beverages', 'Snacks & Sweets', 'Dairy & Eggs', 'Staples & Rice', 'Household', 'Personal Care', 'Frozen Foods', 'Spices & Oils'],
    defaultUnits: ['Piece', 'Pack', 'Kg', 'Gram', 'Liter', 'Bottle', 'Box', 'Carton'],
    fieldLabels: {
      itemMasterTitle: 'Grocery & FMCG Product Master Catalog',
      itemName: 'Item / Product Name',
      subAttribute: 'Weight / Pack Size (e.g. 1kg / 500ml)',
      brandCompany: 'Brand / Distributor',
      secondaryAttr: 'Rack Location & Expiry',
      specField: 'Barcode / SKU',
      unitLabel: 'Unit of Measure',
      priceLabel: 'Wholesale Rate / MRP Retail',
    },
    sampleProducts: [
      { id: 'gen-1', productCode: '2001', name: 'Olpers Milk 1 Litre Full Cream', genericName: '1 Litre Pack', brandName: 'Olpers', companyName: 'FrieslandCampina', category: 'Dairy & Eggs', unit: 'Pack', packSize: '1 Litre', tradePrice: 260.0, retailPrice: 295.0, stockQuantity: 250, barcode: '896400012345', batchNo: 'RK-A1' },
      { id: 'gen-2', productCode: '2002', name: 'Tapal Danedar Tea 450g Pouch', genericName: '450g Pouch', brandName: 'Tapal', companyName: 'Tapal Tea Ltd', category: 'Beverages', unit: 'Pack', packSize: '450g', tradePrice: 580.0, retailPrice: 650.0, stockQuantity: 140, barcode: '896400054321', batchNo: 'RK-B2' },
      { id: 'gen-3', productCode: '2003', name: 'Guard Super Kernel Basmati Rice 5kg', genericName: '5kg Bag', brandName: 'Guard', companyName: 'Guard Agri', category: 'Staples & Rice', unit: 'Kg', packSize: '5kg Bag', tradePrice: 1650.0, retailPrice: 1850.0, stockQuantity: 80, barcode: '896400099887', batchNo: 'RK-C3' },
      { id: 'gen-4', productCode: '2004', name: 'Lays Masala Wavy Chips 50g', genericName: '50g Snack Pack', brandName: 'Lays', companyName: 'PepsiCo', category: 'Snacks & Sweets', unit: 'Piece', packSize: '50g', tradePrice: 45.0, retailPrice: 60.0, stockQuantity: 500, barcode: '896400011223', batchNo: 'RK-A2' },
      { id: 'gen-5', productCode: '2005', name: 'Surf Excel Washing Powder 1kg', genericName: '1kg Box', brandName: 'Surf Excel', companyName: 'Unilever Pakistan', category: 'Household', unit: 'Pack', packSize: '1kg', tradePrice: 620.0, retailPrice: 695.0, stockQuantity: 120, barcode: '896400033445', batchNo: 'RK-[#4]' },
      { id: 'gen-6', productCode: '2006', name: 'Coca Cola 1.5 Litre PET Bottle', genericName: '1.5L PET', brandName: 'Coca-Cola', companyName: 'Coca-Cola Bottlers', category: 'Beverages', unit: 'Bottle', packSize: '1.5 Litre', tradePrice: 160.0, retailPrice: 190.0, stockQuantity: 320, barcode: '896400077889', batchNo: 'RK-[#1]' },
      { id: 'gen-7', productCode: '2007', name: 'National Chili Garlic Sauce 500g', genericName: '500g Bottle', brandName: 'National', companyName: 'National Foods', category: 'Spices & Oils', unit: 'Bottle', packSize: '500g', tradePrice: 230.0, retailPrice: 270.0, stockQuantity: 95, barcode: '896400044556', batchNo: 'RK-D1' },
      { id: 'gen-8', productCode: '2008', name: 'Nestle Everyday Milk Powder 900g', genericName: '900g Pouch', brandName: 'Nestle', companyName: 'Nestle Pakistan', category: 'Dairy & Eggs', unit: 'Pack', packSize: '900g', tradePrice: 1450.0, retailPrice: 1590.0, stockQuantity: 60, barcode: '896400066778', batchNo: 'RK-B1' },
    ]
  },

  electronics: {
    id: 'electronics',
    name: 'Electronics & Mobile Shop',
    shortName: 'Electronics ERP',
    icon: 'Smartphone',
    emoji: '📱',
    color: 'cyan',
    tagline: 'Mobiles, Gadgets, Computers, Appliances & Serial Tracking',
    description: 'Designed for smartphone retailers, computer centers, and electronic appliance showrooms.',
    codePrefix: 'ELC',
    defaultCategories: ['All', 'Smartphones', 'Laptops & PCs', 'Audio & Headphones', 'Smartwatches', 'Accessories & Cables', 'Home Appliances', 'Cameras', 'Power Banks'],
    defaultUnits: ['Piece', 'Set', 'Unit', 'Box', 'Pair'],
    fieldLabels: {
      itemMasterTitle: 'Electronics & Gadgets Inventory Catalog',
      itemName: 'Model & Device Name',
      subAttribute: 'IMEI / Serial Number / Tech Specs',
      brandCompany: 'Brand / OEM Manufacturer',
      secondaryAttr: 'Warranty Period & Model #',
      specField: 'Storage / RAM / Color Variant',
      unitLabel: 'Sales Unit',
      priceLabel: 'Cost Rate / Selling Price',
    },
    sampleProducts: [
      { id: 'elec-1', productCode: '3001', name: 'iPhone 15 Pro 256GB Natural Titanium', genericName: 'IMEI: 359128392182012', brandName: 'Apple', companyName: 'Apple Inc', category: 'Smartphones', unit: 'Piece', packSize: '256GB / 8GB', tradePrice: 385000.0, retailPrice: 415000.0, stockQuantity: 15, barcode: '19425301294', batchNo: '1 Year Apple Warranty' },
      { id: 'elec-2', productCode: '3002', name: 'Samsung Galaxy S24 Ultra 512GB Black', genericName: 'IMEI: 358291039482910', brandName: 'Samsung', companyName: 'Samsung Electronics', category: 'Smartphones', unit: 'Piece', packSize: '512GB / 12GB', tradePrice: 350000.0, retailPrice: 379999.0, stockQuantity: 10, barcode: '880609501234', batchNo: '1 Year Official Warranty' },
      { id: 'elec-3', productCode: '3003', name: 'Anker 20,000mAh PowerCore PowerBank 22.5W', genericName: 'Model: A1363', brandName: 'Anker', companyName: 'Anker Innovations', category: 'Power Banks', unit: 'Piece', packSize: '20000mAh', tradePrice: 9500.0, retailPrice: 11999.0, stockQuantity: 45, barcode: '848061054321', batchNo: '18 Months Warranty' },
      { id: 'elec-4', productCode: '3004', name: 'Audionic Airbud 550 Wireless TWS Earbuds', genericName: 'Bluetooth v5.3', brandName: 'Audionic', companyName: 'Audionic Tech', category: 'Audio & Headphones', unit: 'Piece', packSize: 'Noise Cancelling', tradePrice: 3800.0, retailPrice: 4999.0, stockQuantity: 80, barcode: '695029102938', batchNo: '1 Year Local Warranty' },
      { id: 'elec-5', productCode: '3005', name: 'Dell XPS 13 Intel Core i7 16GB RAM 512GB SSD', genericName: 'Serial: D-XPS9310-88', brandName: 'Dell', companyName: 'Dell Technologies', category: 'Laptops & PCs', unit: 'Unit', packSize: '13.3" FHD Touch', tradePrice: 285000.0, retailPrice: 310000.0, stockQuantity: 8, barcode: '884116345678', batchNo: '1 Year Int Warranty' },
      { id: 'elec-6', productCode: '3006', name: 'Sony 55-inch 4K Ultra HD Smart BRAVIA TV', genericName: 'Model: KD-55X75K', brandName: 'Sony', companyName: 'Sony Corp', category: 'Home Appliances', unit: 'Unit', packSize: '55" Google TV', tradePrice: 165000.0, retailPrice: 185000.0, stockQuantity: 12, barcode: '454873612345', batchNo: '2 Year Panel Warranty' },
      { id: 'elec-7', productCode: '3007', name: 'Baseus 65W GaN Fast Charger 3-Port', genericName: 'Model: CCGAN65-C', brandName: 'Baseus', companyName: 'Baseus China', category: 'Accessories & Cables', unit: 'Piece', packSize: 'Type-C + USB', tradePrice: 5200.0, retailPrice: 6500.0, stockQuantity: 65, barcode: '695315620123', batchNo: '6 Months Warranty' },
    ]
  },

  garments: {
    id: 'garments',
    name: 'Garments & Fashion Boutique',
    shortName: 'Garments ERP',
    icon: 'Shirt',
    emoji: '👕',
    color: 'amber',
    tagline: 'Apparel, Clothing, Shoes, Size & Color Variants Management',
    description: 'Perfect for clothing outlets, fashion boutiques, shoe stores, and tailors with size matrix support.',
    codePrefix: 'GMT',
    defaultCategories: ['All', 'Men Wear', 'Women Wear', 'Kids Collection', 'Footwear', 'Bags & Accessories', 'Winter Wear', 'Unstitched Fabric', 'Formal Suits'],
    defaultUnits: ['Piece', 'Suit', 'Pair', 'Meter', 'Pack', 'Set'],
    fieldLabels: {
      itemMasterTitle: 'Garments & Fashion Collection Catalog',
      itemName: 'Article Name / Design #',
      subAttribute: 'Size (S/M/L/XL) & Color Variant',
      brandCompany: 'Brand / Fashion House',
      secondaryAttr: 'Fabric Type & Season Collection',
      specField: 'Barcode / Article Code',
      unitLabel: 'Selling Unit',
      priceLabel: 'Cost Price / Tag Price (MRP)',
    },
    sampleProducts: [
      { id: 'gmt-1', productCode: '4001', name: 'Men Slim Fit Oxford Cotton Shirt - Royal Blue', genericName: 'Size: L | Color: Royal Blue', brandName: 'Outfitters', companyName: 'Outfitters Clothing', category: 'Men Wear', unit: 'Piece', packSize: 'Size L', tradePrice: 1800.0, retailPrice: 2690.0, stockQuantity: 60, barcode: '786001001001', batchNo: 'Summer 2026' },
      { id: 'gmt-2', productCode: '4002', name: 'Men Stretchable Denim Jeans Pants - Dark Wash', genericName: 'Size: 32 | Color: Indigo', brandName: 'Levi\'s', companyName: 'Levi Strauss & Co', category: 'Men Wear', unit: 'Piece', packSize: 'Waist 32', tradePrice: 2900.0, retailPrice: 4250.0, stockQuantity: 45, barcode: '786001001002', batchNo: 'All Season' },
      { id: 'gmt-3', productCode: '4003', name: 'Designer Printed Lawn 3-Piece Suit (Dupatta+Shirt+Trouser)', genericName: 'Unstitched 3-Piece', brandName: 'Khaadi', companyName: 'Khaadi Textile', category: 'Women Wear', unit: 'Suit', packSize: '3-Piece Set', tradePrice: 3200.0, retailPrice: 4490.0, stockQuantity: 35, barcode: '786001001003', batchNo: 'Lawn Collection' },
      { id: 'gmt-4', productCode: '4004', name: 'Women Genuine Leather Shoulder Handbag - Beige', genericName: 'Color: Beige | Premium Leather', brandName: 'Charles & Keith', companyName: 'Fashion Imports', category: 'Bags & Accessories', unit: 'Piece', packSize: 'Medium', tradePrice: 4500.0, retailPrice: 6800.0, stockQuantity: 20, barcode: '786001001004', batchNo: 'New Arrival' },
      { id: 'gmt-5', productCode: '4005', name: 'Men Casual Leather Loafers Shoes - Brown', genericName: 'Size: 42 / UK 8 | Leather', brandName: 'Bata', companyName: 'Bata Shoes Ltd', category: 'Footwear', unit: 'Pair', packSize: 'Size 42', tradePrice: 3400.0, retailPrice: 4999.0, stockQuantity: 30, barcode: '786001001005', batchNo: 'Formal Line' },
      { id: 'gmt-6', productCode: '4006', name: 'Boys Printed Cotton T-Shirt & Shorts Set', genericName: 'Age: 4-5 Years | Yellow', brandName: 'Jockey Kids', companyName: 'Jockey International', category: 'Kids Collection', unit: 'Set', packSize: 'Age 4-5Y', tradePrice: 1100.0, retailPrice: 1650.0, stockQuantity: 50, barcode: '786001001006', batchNo: 'Kids Casual' },
      { id: 'gmt-7', productCode: '4007', name: 'Unisex Winter Fleece Hooded Sweatshirt - Charcoal', genericName: 'Size: XL | Heavyweight Fleece', brandName: 'Breakout', companyName: 'Breakout Fashion', category: 'Winter Wear', unit: 'Piece', packSize: 'Size XL', tradePrice: 2100.0, retailPrice: 3190.0, stockQuantity: 40, barcode: '786001001007', batchNo: 'Winter Line' },
    ]
  },

  hardware: {
    id: 'hardware',
    name: 'Hardware & Building Materials',
    shortName: 'Hardware ERP',
    icon: 'Hammer',
    emoji: '🏗️',
    color: 'teal',
    tagline: 'Construction, Sanitary, Electrical, Pipes & Bulk Unit Sales',
    description: 'Tailored for hardware stores, sanitary outlets, steel & cement dealers, and building material shops.',
    codePrefix: 'HWD',
    defaultCategories: ['All', 'Cement & Steel', 'Electrical & Cables', 'Plumbing & Pipes', 'Paints & Chemicals', 'Hand Tools & Power Tools', 'Fasteners & Screws', 'Sanitary Ware', 'Tiles & Flooring'],
    defaultUnits: ['Bag', 'Kg', 'Feet', 'Meter', 'Piece', 'Coil', 'Gallon', 'Ton', 'Box'],
    fieldLabels: {
      itemMasterTitle: 'Hardware & Construction Materials Catalog',
      itemName: 'Item Description & Material',
      subAttribute: 'Grade / Gauge / Thickness Specs',
      brandCompany: 'Manufacturer / Brand',
      secondaryAttr: 'Unit of Measure & Rate Matrix',
      specField: 'Item Code / Barcode',
      unitLabel: 'Unit (Bag/Kg/Feet/Meter)',
      priceLabel: 'Contractor Rate / Market Price',
    },
    sampleProducts: [
      { id: 'hwd-1', productCode: '5001', name: 'Lucky Portland Cement 50kg Bag', genericName: 'Grade: Ordinary Portland', brandName: 'Lucky Cement', companyName: 'Lucky Cement Ltd', category: 'Cement & Steel', unit: 'Bag', packSize: '50kg Bag', tradePrice: 1320.0, retailPrice: 1400.0, stockQuantity: 600, barcode: '600001001', batchNo: 'OPC-Grade 53' },
      { id: 'hwd-2', productCode: '5002', name: 'Deformed Steel Bar 1/2 inch (60 Grade)', genericName: '1/2" Diameter | Grade 60', brandName: 'Mughal Steel', companyName: 'Mughal Iron & Steel', category: 'Cement & Steel', unit: 'Ton', packSize: 'Per Ton', tradePrice: 260000.0, retailPrice: 275000.0, stockQuantity: 25, barcode: '600001002', batchNo: 'G-60 Deformed' },
      { id: 'hwd-3', productCode: '5003', name: 'Master Weatherproof Exterior Paint 16 Litres', genericName: '16L Drum | Pure White', brandName: 'Master Paints', companyName: 'Master Chemicals', category: 'Paints & Chemicals', unit: 'Gallon', packSize: '16 Litre Drum', tradePrice: 14200.0, retailPrice: 16500.0, stockQuantity: 30, barcode: '600001003', batchNo: 'Drum 16L' },
      { id: 'hwd-4', productCode: '5004', name: 'Pakistan Cables 7/029 Copper Electric Wire Coil (90 Meters)', genericName: 'Size: 7/029 | 100% Copper', brandName: 'Pakistan Cables', companyName: 'Pakistan Cables Ltd', category: 'Electrical & Cables', unit: 'Coil', packSize: '90 Meter Coil', tradePrice: 11500.0, retailPrice: 13200.0, stockQuantity: 40, barcode: '600001004', batchNo: '7/029 Red' },
      { id: 'hwd-5', productCode: '5005', name: 'Popular PVC Sewerage Pipe 4-inch (10 Feet Length)', genericName: '4" Dia | Heavy Duty Class B', brandName: 'Popular Pipe', companyName: 'Popular Pipes Group', category: 'Plumbing & Pipes', unit: 'Feet', packSize: '10 Feet Length', tradePrice: 1100.0, retailPrice: 1350.0, stockQuantity: 150, barcode: '600001005', batchNo: 'Class B 4-inch' },
      { id: 'hwd-6', productCode: '5006', name: 'Heavy Duty Brass Gate Valve 1-inch Threaded', genericName: '1" Brass | PN16 Pressure', brandName: 'Faisal Sanitary', companyName: 'Faisal Sanitary Fittings', category: 'Sanitary Ware', unit: 'Piece', packSize: '1-inch', tradePrice: 1850.0, retailPrice: 2300.0, stockQuantity: 85, barcode: '600001006', batchNo: 'PN16 Brass' },
      { id: 'hwd-7', productCode: '5007', name: 'Bosch Professional Angle Grinder 750W 4-inch', genericName: 'Model: GWS 750-100', brandName: 'Bosch', companyName: 'Bosch Power Tools', category: 'Hand Tools & Power Tools', unit: 'Piece', packSize: '750W / 11000 RPM', tradePrice: 12800.0, retailPrice: 15500.0, stockQuantity: 15, barcode: '600001007', batchNo: '1 Year Warranty' },
    ]
  }
};

export const getActiveBusinessType = () => {
  if (typeof window === 'undefined') return 'pharmacy';
  try {
    const saved = localStorage.getItem('pos_business_type');
    if (saved && BUSINESS_TYPES[saved]) {
      return saved;
    }
  } catch (err) {
    console.warn('Error reading pos_business_type:', err);
  }
  return 'pharmacy'; // Default fallback
};

export const getActiveBusinessConfig = () => {
  const currentKey = getActiveBusinessType();
  return BUSINESS_TYPES[currentKey] || BUSINESS_TYPES.pharmacy;
};

export const setActiveBusinessType = (typeKey) => {
  if (typeof window === 'undefined') return false;
  if (!BUSINESS_TYPES[typeKey]) return false;
  try {
    localStorage.setItem('pos_business_type', typeKey);
    // Dispatch system-wide custom event for real-time state adaptation across all open modules
    window.dispatchEvent(new CustomEvent('business_type_changed', { detail: { type: typeKey } }));
    return true;
  } catch (err) {
    console.error('Error saving business type:', err);
    return false;
  }
};
