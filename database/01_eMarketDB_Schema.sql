-- ============================================================================
-- eMarket-System - MySQL 8.0 Database Schema (01_eMarketDB_Schema.sql)
-- Khop 17 Entity Class chuan (khong dung vi dien tu, khong warning 1681)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS eMarketDB
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE eMarketDB;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS Notification, Payment, PointHistory, OrderDetail, `Order`,
    CartItem, Cart, ShoppingSession, LoyaltyCard, Customer, CustomPrice,
    CustomerType, Inventory, Product, Supplier, SupermarketStaff, Supermarket;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Supermarket
CREATE TABLE Supermarket (
    supermarketId VARCHAR(20) PRIMARY KEY NOT NULL,
    supermarketName VARCHAR(150) NOT NULL,
    address VARCHAR(255) NOT NULL,
    phoneNumber VARCHAR(15) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Active',
    CONSTRAINT CHK_Supermarket_Status CHECK (status IN ('Active', 'Inactive'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. SupermarketStaff
CREATE TABLE SupermarketStaff (
    staffId VARCHAR(20) PRIMARY KEY NOT NULL,
    supermarketId VARCHAR(20) NOT NULL,
    fullName VARCHAR(100) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'Staff',
    CONSTRAINT FK_Staff_Supermarket FOREIGN KEY (supermarketId)
        REFERENCES Supermarket(supermarketId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Supplier
CREATE TABLE Supplier (
    supplierId VARCHAR(20) PRIMARY KEY NOT NULL,
    supplierName VARCHAR(150) NOT NULL UNIQUE,
    address VARCHAR(255) NOT NULL,
    phoneNumber VARCHAR(15) NOT NULL,
    email VARCHAR(100) NULL,
    taxCode VARCHAR(20) NOT NULL UNIQUE,
    status VARCHAR(30) NOT NULL DEFAULT 'Đang hợp tác',
    CONSTRAINT CHK_Supplier_Status CHECK (status IN ('Đang hợp tác', 'Ngừng cung cấp'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Product
CREATE TABLE Product (
    productId VARCHAR(20) PRIMARY KEY NOT NULL,
    supplierId VARCHAR(20) NOT NULL,
    productName VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL,
    imageUrl VARCHAR(255) NULL,
    description VARCHAR(500) NULL,
    unit VARCHAR(30) NOT NULL,
    listedPrice DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'Đang kinh doanh',
    CONSTRAINT CHK_Product_Price CHECK (listedPrice >= 0),
    CONSTRAINT CHK_Product_Status CHECK (status IN ('Đang kinh doanh', 'Tạm ngừng cung cấp', 'Ngừng kinh doanh')),
    CONSTRAINT FK_Product_Supplier FOREIGN KEY (supplierId)
        REFERENCES Supplier(supplierId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Inventory
CREATE TABLE Inventory (
    supermarketId VARCHAR(20) NOT NULL,
    productId VARCHAR(20) NOT NULL,
    availableQuantity INT NOT NULL DEFAULT 0,
    CONSTRAINT PK_Inventory PRIMARY KEY (supermarketId, productId),
    CONSTRAINT CHK_Inventory_Qty CHECK (availableQuantity >= 0),
    CONSTRAINT FK_Inventory_Supermarket FOREIGN KEY (supermarketId)
        REFERENCES Supermarket(supermarketId),
    CONSTRAINT FK_Inventory_Product FOREIGN KEY (productId)
        REFERENCES Product(productId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. CustomerType
CREATE TABLE CustomerType (
    customerTypeId VARCHAR(20) PRIMARY KEY NOT NULL,
    typeName VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(500) NULL,
    applicableCondition VARCHAR(255) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Đang áp dụng',
    CONSTRAINT CHK_CustomerType_Status CHECK (status IN ('Đang áp dụng', 'Ngừng áp dụng'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. CustomPrice
CREATE TABLE CustomPrice (
    priceId VARCHAR(20) PRIMARY KEY NOT NULL,
    productId VARCHAR(20) NOT NULL,
    supermarketId VARCHAR(20) NOT NULL,
    customerTypeId VARCHAR(20) NOT NULL,
    appliedPrice DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    validFrom DATE NOT NULL,
    validTo DATE NOT NULL,
    CONSTRAINT CHK_CustomPrice_Value CHECK (appliedPrice >= 0),
    CONSTRAINT CHK_CustomPrice_Range CHECK (validTo >= validFrom),
    CONSTRAINT FK_CustomPrice_Product FOREIGN KEY (productId)
        REFERENCES Product(productId),
    CONSTRAINT FK_CustomPrice_Supermarket FOREIGN KEY (supermarketId)
        REFERENCES Supermarket(supermarketId),
    CONSTRAINT FK_CustomPrice_CustomerType FOREIGN KEY (customerTypeId)
        REFERENCES CustomerType(customerTypeId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Customer
CREATE TABLE Customer (
    customerId VARCHAR(20) PRIMARY KEY NOT NULL,
    customerTypeId VARCHAR(20) NOT NULL DEFAULT 'LKH01',
    fullName VARCHAR(100) NOT NULL,
    phoneNumber VARCHAR(15) NOT NULL UNIQUE,
    address VARCHAR(255) NOT NULL,
    email VARCHAR(100) NULL,
    identityNumber VARCHAR(20) NOT NULL UNIQUE,
    status VARCHAR(20) NOT NULL DEFAULT 'Active',
    CONSTRAINT CHK_Customer_Status CHECK (status IN ('Active', 'Inactive')),
    CONSTRAINT FK_Customer_CustomerType FOREIGN KEY (customerTypeId)
        REFERENCES CustomerType(customerTypeId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. LoyaltyCard
CREATE TABLE LoyaltyCard (
    cardId VARCHAR(20) PRIMARY KEY NOT NULL,
    customerId VARCHAR(20) NOT NULL UNIQUE,
    issueDate DATE NOT NULL,
    totalPoints INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'Đang hoạt động',
    CONSTRAINT CHK_LoyaltyCard_Points CHECK (totalPoints >= 0),
    CONSTRAINT CHK_LoyaltyCard_Status CHECK (status IN ('Đang hoạt động', 'Tạm khóa')),
    CONSTRAINT FK_LoyaltyCard_Customer FOREIGN KEY (customerId)
        REFERENCES Customer(customerId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. ShoppingSession
CREATE TABLE ShoppingSession (
    sessionId VARCHAR(36) PRIMARY KEY NOT NULL,
    supermarketId VARCHAR(20) NOT NULL,
    customerId VARCHAR(20) NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    lastActivityTime DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT FK_Session_Supermarket FOREIGN KEY (supermarketId)
        REFERENCES Supermarket(supermarketId),
    CONSTRAINT FK_Session_Customer FOREIGN KEY (customerId)
        REFERENCES Customer(customerId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Cart
CREATE TABLE Cart (
    cartId VARCHAR(20) PRIMARY KEY NOT NULL,
    sessionId VARCHAR(36) NULL,
    customerId VARCHAR(20) NULL,
    supermarketId VARCHAR(20) NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(20) NOT NULL DEFAULT 'Active',
    estimatedTotal DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    CONSTRAINT CHK_Cart_Total CHECK (estimatedTotal >= 0),
    CONSTRAINT CHK_Cart_Status CHECK (status IN ('Active', 'CheckedOut', 'Abandoned')),
    CONSTRAINT FK_Cart_Session FOREIGN KEY (sessionId)
        REFERENCES ShoppingSession(sessionId),
    CONSTRAINT FK_Cart_Customer FOREIGN KEY (customerId)
        REFERENCES Customer(customerId),
    CONSTRAINT FK_Cart_Supermarket FOREIGN KEY (supermarketId)
        REFERENCES Supermarket(supermarketId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. CartItem
CREATE TABLE CartItem (
    cartId VARCHAR(20) NOT NULL,
    productId VARCHAR(20) NOT NULL,
    quantity INT NOT NULL,
    appliedUnitPrice DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    subTotal DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    CONSTRAINT PK_CartItem PRIMARY KEY (cartId, productId),
    CONSTRAINT CHK_CartItem_Qty CHECK (quantity >= 1),
    CONSTRAINT CHK_CartItem_Price CHECK (appliedUnitPrice >= 0),
    CONSTRAINT CHK_CartItem_SubTotal CHECK (subTotal >= 0),
    CONSTRAINT FK_CartItem_Cart FOREIGN KEY (cartId)
        REFERENCES Cart(cartId) ON DELETE CASCADE,
    CONSTRAINT FK_CartItem_Product FOREIGN KEY (productId)
        REFERENCES Product(productId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Order
CREATE TABLE `Order` (
    orderId VARCHAR(20) PRIMARY KEY NOT NULL,
    customerId VARCHAR(20) NOT NULL,
    supermarketId VARCHAR(20) NOT NULL,
    cartId VARCHAR(20) NULL,
    handledByStaffId VARCHAR(20) NULL,
    receiverName VARCHAR(100) NOT NULL,
    receiverPhone VARCHAR(15) NOT NULL,
    shippingAddress VARCHAR(255) NOT NULL,
    orderDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    totalAmount DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    orderStatus VARCHAR(20) NOT NULL DEFAULT 'Pending',
    paymentStatus VARCHAR(20) NOT NULL DEFAULT 'Unpaid',
    CONSTRAINT CHK_Order_Total CHECK (totalAmount >= 0),
    CONSTRAINT CHK_Order_Status CHECK (
        orderStatus IN ('Pending', 'Preparing', 'Shipping', 'Completed', 'Cancelled', 'IssueReported')
    ),
    CONSTRAINT CHK_Order_PaymentStatus CHECK (
        paymentStatus IN ('Unpaid', 'Paid', 'Failed')
    ),
    CONSTRAINT FK_Order_Customer FOREIGN KEY (customerId)
        REFERENCES Customer(customerId),
    CONSTRAINT FK_Order_Supermarket FOREIGN KEY (supermarketId)
        REFERENCES Supermarket(supermarketId),
    CONSTRAINT FK_Order_Cart FOREIGN KEY (cartId)
        REFERENCES Cart(cartId),
    CONSTRAINT FK_Order_Staff FOREIGN KEY (handledByStaffId)
        REFERENCES SupermarketStaff(staffId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. OrderDetail
CREATE TABLE OrderDetail (
    orderId VARCHAR(20) NOT NULL,
    productId VARCHAR(20) NOT NULL,
    quantity INT NOT NULL,
    unitPrice DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    subTotal DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    CONSTRAINT PK_OrderDetail PRIMARY KEY (orderId, productId),
    CONSTRAINT CHK_OrderDetail_Qty CHECK (quantity >= 1),
    CONSTRAINT CHK_OrderDetail_Price CHECK (unitPrice >= 0),
    CONSTRAINT CHK_OrderDetail_SubTotal CHECK (subTotal >= 0),
    CONSTRAINT FK_OrderDetail_Order FOREIGN KEY (orderId)
        REFERENCES `Order`(orderId),
    CONSTRAINT FK_OrderDetail_Product FOREIGN KEY (productId)
        REFERENCES Product(productId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. PointHistory
CREATE TABLE PointHistory (
    historyId VARCHAR(20) PRIMARY KEY NOT NULL,
    cardId VARCHAR(20) NOT NULL,
    orderId VARCHAR(20) NOT NULL UNIQUE,
    eligibleAmount DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    pointsEarned INT NOT NULL,
    transactionDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT CHK_PointHistory_Amount CHECK (eligibleAmount >= 0),
    CONSTRAINT FK_PointHistory_Card FOREIGN KEY (cardId)
        REFERENCES LoyaltyCard(cardId),
    CONSTRAINT FK_PointHistory_Order FOREIGN KEY (orderId)
        REFERENCES `Order`(orderId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Payment
CREATE TABLE Payment (
    transactionId VARCHAR(30) PRIMARY KEY NOT NULL,
    orderId VARCHAR(20) NOT NULL,
    paymentMethod VARCHAR(20) NOT NULL,
    amount DECIMAL(18, 2) NOT NULL DEFAULT 0.00,
    transactionStatus VARCHAR(20) NOT NULL DEFAULT 'Pending',
    transactionDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT CHK_Payment_Amount CHECK (amount >= 0),
    CONSTRAINT CHK_Payment_Method CHECK (paymentMethod IN ('COD', 'Card', 'BankTransfer')),
    CONSTRAINT CHK_Payment_Status CHECK (transactionStatus IN ('Pending', 'Success', 'Failed')),
    CONSTRAINT FK_Payment_Order FOREIGN KEY (orderId)
        REFERENCES `Order`(orderId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Notification
CREATE TABLE Notification (
    notificationId VARCHAR(20) PRIMARY KEY NOT NULL,
    customerId VARCHAR(20) NOT NULL,
    orderId VARCHAR(20) NULL,
    title VARCHAR(150) NOT NULL,
    contents VARCHAR(500) NOT NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'StatusUpdated',
    isRead BOOLEAN NOT NULL DEFAULT FALSE,
    sentDate DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT CHK_Notification_Type CHECK (type IN ('StatusUpdated', 'OrderCompleted', 'OrderIssue')),
    CONSTRAINT FK_Notification_Customer FOREIGN KEY (customerId)
        REFERENCES Customer(customerId),
    CONSTRAINT FK_Notification_Order FOREIGN KEY (orderId)
        REFERENCES `Order`(orderId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
