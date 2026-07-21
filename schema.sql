-- ============================================
-- E-Invoice Billing App - MySQL Schema
-- Shop: Single shop billing + stock + reports
-- ============================================

CREATE DATABASE IF NOT EXISTS einvoice_billing;
USE einvoice_billing;

-- ---------------------------
-- 1. SHOP SETTINGS
-- ---------------------------
CREATE TABLE shop_settings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    shop_name VARCHAR(150) NOT NULL,
    address VARCHAR(255),
    phone VARCHAR(20),
    gstin VARCHAR(20),
    printer_ip VARCHAR(50),
    printer_port INT DEFAULT 9100,
    tax_percent DECIMAL(5,2) DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ---------------------------
-- 2. CATEGORIES
-- ---------------------------
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------
-- 3. PRODUCTS
-- ---------------------------
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    category_id INT,
    price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    unit VARCHAR(20) DEFAULT 'pcs',          -- pcs, kg, litre, cup etc
    stock_qty DECIMAL(10,2) DEFAULT 0.00,
    low_stock_threshold DECIMAL(10,2) DEFAULT 5.00,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    INDEX idx_product_name (name),
    INDEX idx_product_active (is_active)
);

-- ---------------------------
-- 4. BILLS (Invoice header)
-- ---------------------------
CREATE TABLE bills (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bill_no VARCHAR(30) NOT NULL UNIQUE,
    customer_name VARCHAR(100) DEFAULT 'Walk-in Customer',
    customer_phone VARCHAR(20),
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payment_mode ENUM('cash','upi','card','other') DEFAULT 'cash',
    payment_status ENUM('paid','pending') DEFAULT 'paid',
    print_status ENUM('printed','not_printed','reprinted') DEFAULT 'not_printed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bill_date (created_at),
    INDEX idx_bill_no (bill_no)
);

-- ---------------------------
-- 5. BILL ITEMS (Invoice lines)
-- ---------------------------
CREATE TABLE bill_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bill_id INT NOT NULL,
    product_id INT,
    product_name VARCHAR(150) NOT NULL,   -- snapshot at time of billing
    price DECIMAL(10,2) NOT NULL,         -- snapshot price
    qty DECIMAL(10,2) NOT NULL,
    item_total DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
    INDEX idx_billitem_bill (bill_id)
);

-- ---------------------------
-- 6. STOCK MOVEMENTS (stock in/out log)
-- ---------------------------
CREATE TABLE stock_movements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    movement_type ENUM('in','out','adjustment') NOT NULL,
    qty DECIMAL(10,2) NOT NULL,
    reason VARCHAR(150),                 -- 'purchase', 'sale', 'wastage', 'manual correction'
    reference_bill_id INT NULL,          -- linked bill if movement_type = out (sale)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (reference_bill_id) REFERENCES bills(id) ON DELETE SET NULL,
    INDEX idx_stockmove_product (product_id),
    INDEX idx_stockmove_date (created_at)
);

-- ---------------------------
-- Seed default shop settings row
-- ---------------------------
INSERT INTO shop_settings (shop_name, address, phone, tax_percent, printer_ip, printer_port)
VALUES ('My Tea Shop', 'Coimbatore, Tamil Nadu', '9999999999', 0.00, '192.168.1.100', 9100);
