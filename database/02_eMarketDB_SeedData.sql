-- ============================================================================
-- eMarket-System - Sample Seed Data (02_eMarketDB_SeedData.sql)
-- Khop 17 bang (khong dung vi dien tu), giu trang thai tieng Anh chuan
-- ============================================================================

USE eMarketDB;

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE Notification;
TRUNCATE TABLE Payment;
TRUNCATE TABLE PointHistory;
TRUNCATE TABLE OrderDetail;
TRUNCATE TABLE `Order`;
TRUNCATE TABLE CartItem;
TRUNCATE TABLE Cart;
TRUNCATE TABLE ShoppingSession;
TRUNCATE TABLE LoyaltyCard;
TRUNCATE TABLE Customer;
TRUNCATE TABLE CustomPrice;
TRUNCATE TABLE CustomerType;
TRUNCATE TABLE Inventory;
TRUNCATE TABLE Product;
TRUNCATE TABLE Supplier;
TRUNCATE TABLE SupermarketStaff;
TRUNCATE TABLE Supermarket;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Chi nhanh sieu thi (3 chi nhanh)
INSERT INTO Supermarket (supermarketId, supermarketName, address, phoneNumber, status) VALUES
('ST01', 'eMarket Hà Đông', '102 Trần Phú, Q. Hà Đông, Hà Nội', '0243311223', 'Active'),
('ST02', 'eMarket Cầu Giấy', '241 Xuân Thủy, Q. Cầu Giấy, Hà Nội', '0243344556', 'Active'),
('ST03', 'eMarket Hoàn Kiếm', '18 Lý Thường Kiệt, Q. Hoàn Kiếm, Hà Nội', '0243377889', 'Active');

-- 2. Nhan vien chi nhanh
INSERT INTO SupermarketStaff (staffId, supermarketId, fullName, role) VALUES
('NV001', 'ST01', 'Trần Văn Nam', 'Staff'),
('NV002', 'ST02', 'Lê Thị Hoa', 'Staff'),
('NV003', 'ST03', 'Phạm Đức Anh', 'Staff');

-- 3. Nha cung cap
INSERT INTO Supplier (supplierId, supplierName, address, phoneNumber, email, taxCode, status) VALUES
('NCC01', 'Công ty CP Sữa Việt Nam (Vinamilk)', '10 Tân Trào, Q.7, TP.HCM', '0285415555', 'contact@vinamilk.com.vn', '0300588569', 'Đang hợp tác'),
('NCC02', 'Tập đoàn Lộc Trời (Gạo ST25)', '23 Hà Hoàng Hổ, Long Xuyên, An Giang', '0296384154', 'info@loctroi.vn', '1600192619', 'Đang hợp tác'),
('NCC03', 'Công ty Thực phẩm Hữu cơ Hà Nội', 'KCN Quang Minh, Mê Linh, Hà Nội', '0243818229', 'sales@organic-hn.vn', '0106892311', 'Đang hợp tác');

-- 4. San pham (du 3 trang thai kinh doanh)
INSERT INTO Product (productId, supplierId, productName, category, imageUrl, description, unit, listedPrice, status) VALUES
('SP001', 'NCC01', 'Sữa tươi tiệt trùng Vinamilk 100% Ít đường (Lốc 4x180ml)', 'Sữa & Chế phẩm sữa', 'sp001.png', 'Sữa tươi tiệt trùng giàu canxi và vitamin D3', 'Lốc', 34000.00, 'Đang kinh doanh'),
('SP002', 'NCC02', 'Gạo ST25 Thượng Hạng Túi 5kg', 'Lương thực & Đồ khô', 'sp002.png', 'Gạo thơm đặc sản Sóc Trăng hạt dài dẻo mềm', 'Túi 5kg', 185000.00, 'Đang kinh doanh'),
('SP003', 'NCC03', 'Rau cải ngọt hữu cơ VietGAP (Gói 500g)', 'Thực phẩm tươi sống', 'sp003.png', 'Thu hoạch trong ngày đạt chuẩn VietGAP', 'Gói', 18000.00, 'Đang kinh doanh'),
('SP004', 'NCC01', 'Sữa chua ăn Vinamilk Nha đam (Lốc 4 hộp)', 'Sữa & Chế phẩm sữa', 'sp004.png', 'Sữa chua lên men tự nhiên bổ sung nha đam', 'Lốc', 28000.00, 'Đang kinh doanh'),
('SP005', 'NCC01', 'Nước ép cam nguyên chất Vfresh 1L', 'Đồ uống & Sữa', 'sp005.png', 'Nước ép cam 100% không đường bổ sung', 'Hộp 1L', 45000.00, 'Tạm ngừng cung cấp'),
('SP006', 'NCC02', 'Gạo lứt huyết rồng hữu cơ 2kg', 'Lương thực & Đồ khô', 'sp006.png', 'Gạo lứt giàu chất xơ tốt cho sức khỏe', 'Túi 2kg', 78000.00, 'Ngừng kinh doanh');

-- 5. Ton kho theo chi nhanh
INSERT INTO Inventory (supermarketId, productId, availableQuantity) VALUES
('ST01', 'SP001', 45), ('ST01', 'SP002', 20), ('ST01', 'SP003', 30), ('ST01', 'SP004', 0), ('ST01', 'SP005', 10), ('ST01', 'SP006', 0),
('ST02', 'SP001', 60), ('ST02', 'SP002', 15), ('ST02', 'SP003', 25), ('ST02', 'SP004', 40), ('ST02', 'SP005', 12), ('ST02', 'SP006', 5),
('ST03', 'SP001', 35), ('ST03', 'SP002', 10), ('ST03', 'SP003', 18), ('ST03', 'SP004', 22), ('ST03', 'SP005', 0),  ('ST03', 'SP006', 0);

-- 6. Loai khach hang
INSERT INTO CustomerType (customerTypeId, typeName, description, applicableCondition, status) VALUES
('LKH01', 'Khách hàng Thường', 'Khách hàng mặc định khi đăng ký', 'Đăng ký tài khoản thành viên', 'Đang áp dụng'),
('LKH02', 'Khách hàng Thân thiết', 'Khách đã được cấp thẻ thân thiết', 'Có đơn hàng hoàn tất từ 100.000đ trở lên', 'Đang áp dụng'),
('LKH03', 'Khách hàng VIP', 'Hưởng chính sách giá ưu đãi riêng từng chi nhánh', 'Tích lũy từ 100 điểm trở lên', 'Đang áp dụng');

-- 7. Gia ban rieng cho ST01 (VIP)
INSERT INTO CustomPrice (priceId, productId, supermarketId, customerTypeId, appliedPrice, validFrom, validTo) VALUES
('BG001', 'SP001', 'ST01', 'LKH03', 30000.00, '2026-01-01', '2027-12-31'),
('BG002', 'SP002', 'ST01', 'LKH03', 165000.00, '2026-01-01', '2027-12-31');

-- 8. Khach hang mau
INSERT INTO Customer (customerId, customerTypeId, fullName, phoneNumber, address, email, identityNumber, status) VALUES
('KH001', 'LKH03', 'Nguyễn Minh Anh', '0901234567', 'Số 12 Nguyễn Trãi, Hà Đông, Hà Nội', 'minhanh@gmail.com', '001300001122', 'Active'),
('KH002', 'LKH01', 'Hoàng Quốc Bảo', '0902345678', 'Số 45 Cầu Giấy, Hà Nội', 'quocbao@gmail.com', '001200003344', 'Active'),
('KH003', 'LKH01', 'Phạm Thu Hương', '0903456789', 'Số 88 Quang Trung, Hà Đông, Hà Nội', 'thuhuong@gmail.com', '001301005566', 'Active');

-- 9. The khach hang than thiet (chi KH001 co the LYL001; KH003 chua co de test lap the)
INSERT INTO LoyaltyCard (cardId, customerId, issueDate, totalPoints, status) VALUES
('LYL001', 'KH001', '2026-10-15', 120, 'Đang hoạt động');

-- 10. Phien lam viec & Gio hang mau
INSERT INTO ShoppingSession (sessionId, supermarketId, customerId, createdAt, lastActivityTime) VALUES
('SES-001', 'ST01', 'KH001', NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),
('SES-002', 'ST01', 'KH003', NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
('SES-003', 'ST01', 'KH002', NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
('SES-004', 'ST02', 'KH002', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY);

INSERT INTO Cart (cartId, sessionId, customerId, supermarketId, createdAt, status, estimatedTotal) VALUES
('CART01', 'SES-001', 'KH001', 'ST01', NOW() - INTERVAL 3 DAY, 'CheckedOut', 195000.00),
('CART02', 'SES-002', 'KH003', 'ST01', NOW() - INTERVAL 1 DAY, 'CheckedOut', 185000.00),
('CART03', 'SES-003', 'KH002', 'ST01', NOW() - INTERVAL 1 DAY, 'CheckedOut', 52000.00),
('CART04', 'SES-004', 'KH002', 'ST02', NOW() - INTERVAL 2 DAY, 'Abandoned',  185000.00);

INSERT INTO CartItem (cartId, productId, quantity, appliedUnitPrice, subTotal) VALUES
('CART01', 'SP001', 1, 30000.00,  30000.00),
('CART01', 'SP002', 1, 165000.00, 165000.00),
('CART02', 'SP002', 1, 185000.00, 185000.00),
('CART03', 'SP001', 1, 34000.00,  34000.00),
('CART03', 'SP003', 1, 18000.00,  18000.00);

-- 11. Don hang mau (Completed >= 100k cho KH003, < 100k cho KH002, Pending, Cancelled)
INSERT INTO `Order` (
    orderId, customerId, supermarketId, cartId, handledByStaffId,
    receiverName, receiverPhone, shippingAddress, orderDate, totalAmount, orderStatus, paymentStatus
) VALUES
('DH202601', 'KH001', 'ST01', 'CART01', 'NV001', 'Nguyễn Minh Anh', '0901234567', 'Số 12 Nguyễn Trãi, Hà Đông', NOW() - INTERVAL 3 DAY, 195000.00, 'Completed', 'Paid'),
('DH202602', 'KH003', 'ST01', 'CART02', 'NV001', 'Phạm Thu Hương',  '0903456789', 'Số 88 Quang Trung, Hà Đông', NOW() - INTERVAL 1 DAY, 185000.00, 'Completed', 'Paid'),
('DH202603', 'KH002', 'ST01', 'CART03', 'NV001', 'Hoàng Quốc Bảo',  '0902345678', 'Số 45 Cầu Giấy, Hà Nội',     NOW() - INTERVAL 1 DAY,  52000.00, 'Completed', 'Paid'),
('DH202604', 'KH001', 'ST01', NULL,     NULL,    'Nguyễn Minh Anh', '0901234567', 'Số 12 Nguyễn Trãi, Hà Đông', NOW(),                   60000.00, 'Pending',   'Unpaid'),
('DH202605', 'KH002', 'ST02', 'CART04', 'NV002', 'Hoàng Quốc Bảo',  '0902345678', 'Số 45 Cầu Giấy, Hà Nội',     NOW() - INTERVAL 2 DAY, 185000.00, 'Cancelled', 'Failed');

-- 12. Chi tiet don hang
INSERT INTO OrderDetail (orderId, productId, quantity, unitPrice, subTotal) VALUES
('DH202601', 'SP001', 1,  30000.00,  30000.00),
('DH202601', 'SP002', 1, 165000.00, 165000.00),
('DH202602', 'SP002', 1, 185000.00, 185000.00),
('DH202603', 'SP001', 1,  34000.00,  34000.00),
('DH202603', 'SP003', 1,  18000.00,  18000.00),
('DH202604', 'SP001', 2,  30000.00,  60000.00),
('DH202605', 'SP002', 1, 185000.00, 185000.00);

-- 13. Giao dich thanh toan (COD, Card, BankTransfer)
INSERT INTO Payment (transactionId, orderId, paymentMethod, amount, transactionStatus, transactionDate) VALUES
('TT001', 'DH202601', 'Card',         195000.00, 'Success', NOW() - INTERVAL 3 DAY),
('TT002', 'DH202602', 'BankTransfer', 185000.00, 'Success', NOW() - INTERVAL 1 DAY),
('TT003', 'DH202603', 'COD',           52000.00, 'Success', NOW() - INTERVAL 1 DAY),
('TT004', 'DH202604', 'COD',           60000.00, 'Pending', NOW()),
('TT005', 'DH202605', 'Card',         185000.00, 'Failed',  NOW() - INTERVAL 2 DAY);

-- 14. Lich su tich diem
INSERT INTO PointHistory (historyId, cardId, orderId, eligibleAmount, pointsEarned, transactionDate) VALUES
('PT001', 'LYL001', 'DH202601', 195000.00, 19, NOW() - INTERVAL 3 DAY);

-- 15. Thong bao don hang
INSERT INTO Notification (notificationId, customerId, orderId, title, contents, type, isRead, sentDate) VALUES
('TB001', 'KH001', 'DH202601', 'Đơn hàng hoàn tất', 'Đơn hàng DH202601 đã hoàn tất và được cộng 19 điểm.', 'OrderCompleted', TRUE,  NOW() - INTERVAL 3 DAY),
('TB002', 'KH003', 'DH202602', 'Đủ điều kiện lập thẻ', 'Đơn hàng DH202602 đạt từ 100.000đ, đủ điều kiện lập thẻ thân thiết.', 'OrderCompleted', FALSE, NOW() - INTERVAL 1 DAY),
('TB003', 'KH002', 'DH202605', 'Đơn hàng đã hủy', 'Đơn hàng DH202605 đã bị hủy do thanh toán thất bại.', 'OrderIssue',     FALSE, NOW() - INTERVAL 2 DAY);


SELECT table_name, table_rows
   FROM information_schema.tables
   WHERE table_schema = 'eMarketDB'
   ORDER BY table_name;
   
SELECT c.customerId, c.customerTypeId, lc.cardId, lc.totalPoints
FROM Customer c LEFT JOIN LoyaltyCard lc ON c.customerId = lc.customerId
WHERE c.customerId = 'KH001';