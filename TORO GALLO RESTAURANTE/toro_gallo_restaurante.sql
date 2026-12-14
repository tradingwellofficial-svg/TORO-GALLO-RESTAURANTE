/*M!999999\- enable the sandbox mode */ 
-- MariaDB dump 10.19  Distrib 10.11.19-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: toro_gallo
-- ------------------------------------------------------
-- Server version	10.11.19-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `admin_users`
--

DROP TABLE IF EXISTS `admin_users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_users` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `email` varchar(160) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('owner','manager','cashier') NOT NULL DEFAULT 'manager',
  `permissions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`permissions`)),
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admin_users`
--

LOCK TABLES `admin_users` WRITE;
/*!40000 ALTER TABLE `admin_users` DISABLE KEYS */;
INSERT INTO `admin_users` VALUES
(1,'Administrador TORO GALLO','admin@torogallo.com','$2y$10$Pn3rTAbpwsRZpPJnFdiStOW7VPmkotbZBNyS/XOV8aPoXUgx6KxT6','owner',NULL,1,'2026-12-14 09:37:17','2026-12-08 14:35:20');
/*!40000 ALTER TABLE `admin_users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `slug` varchar(140) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `emoji` varchar(24) NOT NULL DEFAULT '?´©Å',
  `accent` varchar(20) NOT NULL DEFAULT '#d84a2b',
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES
(1,'Desayunos ┬À Arepas','arepas','El alma de la ma├▒ana. Reci├®n hechas, bien rellenas.','­ƒ½ô','#e06a32',10,1,'2026-12-08 14:35:21'),
(2,'Desayunos ┬À Empanadas','empanadas','Criollas, crujientes y con sabor de casa.','­ƒÑƒ','#d99b2b',20,1,'2026-12-08 14:35:21'),
(3,'Desayunos ┬À S├índwiches','sandwiches','Pan suave, relleno generoso y papas fritas.','­ƒÑ¬','#c78334',30,1,'2026-12-08 14:35:21'),
(4,'Panquecas, Avena y M├ís','dulces','Desayunos c├ílidos para empezar distinto.','­ƒÑ×','#ba6d42',40,1,'2026-12-08 14:35:21'),
(5,'Almuerzos','almuerzos','Platos criollos y combos para compartir.','­ƒìø','#b44b2f',50,1,'2026-12-08 14:35:21'),
(6,'Parrillas','parrillas','Cortes al fuego, chorizos, contornos y guasacaca.','­ƒÑ®','#c52f23',60,1,'2026-12-08 14:35:21'),
(7,'Comida R├ípida','comida-rapida','Hamburguesas, perros y combos sin vueltas.','­ƒìö','#e36f25',70,1,'2026-12-08 14:35:21'),
(8,'Pizzas','pizzas','Masa artesanal, queso y tus ingredientes favoritos.','­ƒìò','#db3b2a',80,1,'2026-12-08 14:35:21'),
(9,'Cajitas Broster','cajitas','Pollo broster, papas y salsas para compartir.','­ƒìù','#d58724',90,1,'2026-12-08 14:35:21'),
(10,'Raciones y Ensaladas','raciones','Contornos, ensaladas, guasacaca y postres.','­ƒìƒ','#a97c2a',100,1,'2026-12-08 14:35:21'),
(11,'Batidos y Cocadas','batidos','Frescura venezolana, coco y frutas.','­ƒÑñ','#d66b32',110,1,'2026-12-08 14:35:21'),
(12,'Bebidas','bebidas','Refrescos, aguas, maltas y cervezas.','­ƒì╗','#a86b2c',120,1,'2026-12-08 14:35:21'),
(13,'Botellas','botellas','Para brindar y compartir.','­ƒì¥','#8c5a26',130,1,'2026-12-08 14:35:21'),
(14,'PARRILLA','parrilla','','­ƒì¢´©Å','#d94327',14,1,'2026-12-09 13:52:09');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customers`
--

DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(160) NOT NULL,
  `phone` varchar(40) NOT NULL,
  `phone_normalized` varchar(30) NOT NULL,
  `email` varchar(160) DEFAULT NULL,
  `cedula` varchar(30) DEFAULT NULL,
  `points` int(11) NOT NULL DEFAULT 0,
  `orders_count` int(11) NOT NULL DEFAULT 0,
  `total_spent` decimal(12,2) NOT NULL DEFAULT 0.00,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `phone_normalized` (`phone_normalized`),
  KEY `idx_customers_phone` (`phone_normalized`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customers`
--

LOCK TABLES `customers` WRITE;
/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `delivery_zones`
--

DROP TABLE IF EXISTS `delivery_zones`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `delivery_zones` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(140) NOT NULL,
  `fee` decimal(10,2) NOT NULL DEFAULT 0.00,
  `eta_min` int(11) NOT NULL DEFAULT 30,
  `eta_max` int(11) NOT NULL DEFAULT 50,
  `center_lat` decimal(10,7) DEFAULT NULL,
  `center_lng` decimal(10,7) DEFAULT NULL,
  `radius_km` decimal(6,2) NOT NULL DEFAULT 3.00,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `delivery_zones`
--

LOCK TABLES `delivery_zones` WRITE;
/*!40000 ALTER TABLE `delivery_zones` DISABLE KEYS */;
INSERT INTO `delivery_zones` VALUES
(25,'Yaritagua ┬À Centro',2.00,25,40,10.0786000,-69.1265000,2.50,1,1),
(26,'Cimarr├│n Andresote ┬À v├¡a de servicio',1.50,20,35,10.0880000,-69.1180000,3.00,1,2),
(27,'La Villa / El Cardonal',2.50,30,45,10.0700000,-69.1400000,3.50,1,3),
(28,'San Andr├®s / El Rodeo',2.50,30,45,10.0620000,-69.1080000,3.50,1,4),
(29,'Guama',3.50,35,55,10.0950000,-69.0950000,4.00,1,5),
(30,'Chivacoa',5.00,40,65,10.1550000,-68.8950000,7.00,1,6),
(31,'Urachiche',5.00,40,65,10.1620000,-69.0050000,7.00,1,7),
(32,'Otra zona (coordinar por WhatsApp)',4.00,45,75,NULL,NULL,0.00,1,8);
/*!40000 ALTER TABLE `delivery_zones` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `drivers`
--

DROP TABLE IF EXISTS `drivers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `drivers` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(160) NOT NULL,
  `email` varchar(160) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `document_id` varchar(40) NOT NULL DEFAULT '',
  `phone` varchar(40) NOT NULL DEFAULT '',
  `phone_normalized` varchar(30) NOT NULL DEFAULT '',
  `photo_path` varchar(255) DEFAULT NULL,
  `document_photo_path` varchar(255) DEFAULT NULL,
  `vehicle_type` varchar(60) NOT NULL DEFAULT 'moto',
  `vehicle_brand` varchar(80) NOT NULL DEFAULT '',
  `vehicle_model` varchar(80) NOT NULL DEFAULT '',
  `vehicle_color` varchar(60) NOT NULL DEFAULT '',
  `vehicle_plate` varchar(30) NOT NULL DEFAULT '',
  `availability` enum('available','off_duty') NOT NULL DEFAULT 'available',
  `active` tinyint(1) NOT NULL DEFAULT 0,
  `last_seen_at` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_drivers_active` (`active`,`availability`),
  KEY `idx_drivers_phone` (`phone_normalized`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `drivers`
--

LOCK TABLES `drivers` WRITE;
/*!40000 ALTER TABLE `drivers` DISABLE KEYS */;
/*!40000 ALTER TABLE `drivers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_items`
--

DROP TABLE IF EXISTS `inventory_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_items` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(140) NOT NULL,
  `unit` varchar(30) NOT NULL DEFAULT 'und',
  `stock` decimal(12,3) NOT NULL DEFAULT 0.000,
  `min_stock` decimal(12,3) NOT NULL DEFAULT 0.000,
  `unit_cost` decimal(10,2) NOT NULL DEFAULT 0.00,
  `expiry_date` date DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=42 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_items`
--

LOCK TABLES `inventory_items` WRITE;
/*!40000 ALTER TABLE `inventory_items` DISABLE KEYS */;
INSERT INTO `inventory_items` VALUES
(1,'Harina de ma├¡z precocida','kg',45.000,10.000,1.20,NULL,1,'2026-12-08 14:35:21','2026-12-10 13:27:40'),
(2,'Harina de trigo','kg',35.000,8.000,1.10,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(3,'Queso amarillo','kg',12.000,3.000,7.50,NULL,1,'2026-12-08 14:35:21','2026-12-10 13:27:40'),
(4,'Queso de a├▒o','kg',6.000,2.000,8.50,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(5,'Pollo','kg',28.000,8.000,4.20,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(6,'Carne de res','kg',22.000,6.000,7.80,NULL,1,'2026-12-08 14:35:21','2026-12-10 13:27:40'),
(7,'Pernil','kg',14.000,4.000,6.50,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(8,'Jam├│n','kg',9.000,2.000,5.90,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(9,'Caraotas','kg',12.000,3.000,2.40,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(10,'Carne molida','kg',16.000,4.000,6.80,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(11,'Papas','kg',55.000,15.000,1.40,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(12,'Yuca','kg',25.000,6.000,1.10,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(13,'Pl├ítano','kg',22.000,6.000,0.90,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(14,'Arroz','kg',40.000,10.000,1.30,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(15,'Pasta','kg',16.000,4.000,1.60,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(16,'Chorizo','und',48.000,12.000,1.75,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(17,'Solomo','kg',18.000,5.000,11.50,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(18,'Pulpa de cerdo','kg',15.000,4.000,6.90,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(19,'Milanesa de pollo','kg',18.000,5.000,5.20,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(20,'Huevos','und',120.000,30.000,0.22,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(21,'Leche','L',24.000,6.000,1.45,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(22,'Nutella','kg',4.000,1.000,9.90,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(23,'Avena en hojuelas','kg',10.000,3.000,2.30,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(24,'Corn flakes','kg',5.000,2.000,4.50,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(25,'Pan de s├índwich','und',40.000,10.000,1.80,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(26,'Vegetales','kg',18.000,5.000,1.80,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(27,'Salsas','L',8.000,2.000,3.20,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(28,'Aceite','L',20.000,5.000,2.10,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(29,'Refresco 2 Lts','und',24.000,6.000,2.60,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(30,'Refresco de lata','und',48.000,12.000,1.10,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(31,'Malta','und',30.000,8.000,0.45,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(32,'Agua Minalba','und',40.000,10.000,0.70,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(33,'Cerveza Polar','und',48.000,12.000,0.80,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(34,'Coco','und',25.000,6.000,0.80,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(35,'Frutas para batidos','kg',20.000,5.000,2.20,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(36,'Oreo','und',12.000,3.000,1.20,NULL,1,'2026-12-08 14:35:21','2026-12-09 13:43:03'),
(37,'Hielo','kg',30.000,8.000,0.20,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(38,'Az├║car','kg',15.000,4.000,1.00,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(39,'Tocineta','kg',5.000,1.500,8.40,NULL,1,'2026-12-08 14:35:21','2026-12-08 14:35:21');
/*!40000 ALTER TABLE `inventory_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_movements`
--

DROP TABLE IF EXISTS `inventory_movements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_movements` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `inventory_item_id` int(10) unsigned NOT NULL,
  `movement_type` enum('sale','waste','restock','adjustment','sale_return') NOT NULL,
  `quantity` decimal(12,3) NOT NULL,
  `balance_after` decimal(12,3) NOT NULL DEFAULT 0.000,
  `note` varchar(300) DEFAULT NULL,
  `order_id` bigint(20) unsigned DEFAULT NULL,
  `admin_user_id` int(10) unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_movements_item` (`inventory_item_id`),
  KEY `fk_movements_order` (`order_id`),
  KEY `fk_movements_admin` (`admin_user_id`),
  KEY `idx_movements_created` (`created_at`),
  CONSTRAINT `fk_movements_admin` FOREIGN KEY (`admin_user_id`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_movements_item` FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_movements_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_movements`
--

LOCK TABLES `inventory_movements` WRITE;
/*!40000 ALTER TABLE `inventory_movements` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory_movements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `loyalty_transactions`
--

DROP TABLE IF EXISTS `loyalty_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `loyalty_transactions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `order_id` bigint(20) unsigned DEFAULT NULL,
  `points` int(11) NOT NULL,
  `transaction_type` enum('earn','redeem','adjustment') NOT NULL DEFAULT 'earn',
  `note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_loyalty_customer` (`customer_id`),
  KEY `fk_loyalty_order` (`order_id`),
  CONSTRAINT `fk_loyalty_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_loyalty_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `loyalty_transactions`
--

LOCK TABLES `loyalty_transactions` WRITE;
/*!40000 ALTER TABLE `loyalty_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `loyalty_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `option_groups`
--

DROP TABLE IF EXISTS `option_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `option_groups` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `product_id` int(10) unsigned NOT NULL,
  `name` varchar(140) NOT NULL,
  `group_type` enum('single','multiple') NOT NULL DEFAULT 'single',
  `is_required` tinyint(1) NOT NULL DEFAULT 0,
  `min_select` int(11) NOT NULL DEFAULT 0,
  `max_select` int(11) NOT NULL DEFAULT 1,
  `pricing_rule` varchar(40) NOT NULL DEFAULT 'standard',
  `helper_text` varchar(255) DEFAULT NULL,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `fk_groups_product` (`product_id`),
  CONSTRAINT `fk_groups_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `option_groups`
--

LOCK TABLES `option_groups` WRITE;
/*!40000 ALTER TABLE `option_groups` DISABLE KEYS */;
INSERT INTO `option_groups` VALUES
(1,1,'Elige tu relleno','single',1,1,1,'standard',NULL,1),
(2,3,'Sabor base','single',1,1,1,'standard',NULL,1),
(3,3,'Sabores adicionales','multiple',0,0,3,'three_for_2_50','1 o 2 sabores: +$1.00 c/u ┬À 3 sabores: +$2.50',2),
(4,4,'Sabores adicionales','multiple',0,0,3,'three_for_2_50','1 o 2 sabores: +$1.00 c/u ┬À 3 sabores: +$2.50',1),
(5,5,'Elige tu relleno','single',1,1,1,'standard',NULL,1),
(6,8,'Sabor base','single',1,1,1,'standard',NULL,1),
(7,8,'Sabores adicionales','multiple',0,0,3,'three_for_2_50','1 o 2 sabores: +$1.00 c/u ┬À 3 sabores: +$2.50',2),
(8,9,'Empanada 1','single',1,1,1,'standard',NULL,1),
(9,9,'Empanada 2','single',1,1,1,'standard',NULL,2),
(10,9,'Bebida','single',1,1,1,'standard',NULL,3),
(11,10,'Sabores de tus empanadas','multiple',1,4,4,'standard',NULL,1),
(12,35,'Elige yuca o hallaquita','single',1,1,1,'standard',NULL,1),
(13,36,'Elige 2 contornos','multiple',1,2,2,'standard',NULL,1),
(14,37,'Elige 2 contornos','multiple',1,2,2,'standard',NULL,1),
(15,38,'Elige 2 contornos','multiple',1,2,2,'standard',NULL,1),
(16,39,'Elige 2 contornos','multiple',1,2,2,'standard',NULL,1),
(17,43,'Elige tu prote├¡na','single',1,1,1,'standard',NULL,1),
(18,44,'Elige 2 prote├¡nas','multiple',1,2,2,'standard',NULL,1),
(19,45,'Elige 3 prote├¡nas','multiple',1,3,3,'standard',NULL,1),
(20,46,'Prote├¡na','single',1,1,1,'standard',NULL,1),
(21,46,'Bebida','single',1,1,1,'standard',NULL,2),
(22,49,'Ingredientes extra','multiple',0,0,6,'standard','Vegetales +$0.50 ┬À Otros +$1.00',1),
(23,50,'Elige 4 ingredientes incluidos','multiple',1,4,4,'standard',NULL,1),
(24,50,'Ingredientes extra','multiple',0,0,5,'standard','Vegetales +$0.50 ┬À Otros +$1.00',2),
(25,51,'Elige tu contorno','single',1,1,1,'standard',NULL,1),
(26,52,'Elige tu contorno','single',1,1,1,'standard',NULL,1),
(27,53,'Elige chorizo o salchicha','single',1,1,1,'standard',NULL,1),
(28,66,'Elige tu sabor','single',1,1,1,'standard',NULL,1);
/*!40000 ALTER TABLE `option_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `options`
--

DROP TABLE IF EXISTS `options`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `options` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `group_id` int(10) unsigned NOT NULL,
  `name` varchar(140) NOT NULL,
  `price_delta` decimal(10,2) NOT NULL DEFAULT 0.00,
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `fk_options_group` (`group_id`),
  CONSTRAINT `fk_options_group` FOREIGN KEY (`group_id`) REFERENCES `option_groups` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=111 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `options`
--

LOCK TABLES `options` WRITE;
/*!40000 ALTER TABLE `options` DISABLE KEYS */;
INSERT INTO `options` VALUES
(1,1,'Pollo',0.00,0,1,1),
(2,1,'Jam├│n con Queso',0.00,0,1,2),
(3,1,'Caraotas',0.00,0,1,3),
(4,1,'Carne Molida',0.00,0,1,4),
(5,2,'Queso amarillo',0.00,0,1,1),
(6,2,'Mechada',0.00,0,1,2),
(7,2,'Pollo',0.00,0,1,3),
(8,3,'Queso amarillo',1.00,0,1,1),
(9,3,'Mechada',1.00,0,1,2),
(10,3,'Pollo',1.00,0,1,3),
(11,4,'Queso amarillo',1.00,0,1,1),
(12,4,'Mechada',1.00,0,1,2),
(13,4,'Pollo',1.00,0,1,3),
(14,5,'Pollo',0.00,0,1,1),
(15,5,'Jam├│n con Queso',0.00,0,1,2),
(16,5,'Caraotas',0.00,0,1,3),
(17,5,'Carne Molida',0.00,0,1,4),
(18,6,'Queso amarillo',0.00,0,1,1),
(19,6,'Mechada',0.00,0,1,2),
(20,6,'Pollo',0.00,0,1,3),
(21,7,'Queso amarillo',1.00,0,1,1),
(22,7,'Mechada',1.00,0,1,2),
(23,7,'Pollo',1.00,0,1,3),
(24,8,'Pollo',0.00,0,1,1),
(25,8,'Jam├│n con Queso',0.00,0,1,2),
(26,8,'Caraotas',0.00,0,1,3),
(27,8,'Carne Molida',0.00,0,1,4),
(28,9,'Pollo',0.00,0,1,1),
(29,9,'Jam├│n con Queso',0.00,0,1,2),
(30,9,'Caraotas',0.00,0,1,3),
(31,9,'Carne Molida',0.00,0,1,4),
(32,10,'Refresco de vaso',0.00,0,1,1),
(33,10,'Malta',0.00,0,1,2),
(34,10,'Agua Minalba 355 ml',0.00,0,1,3),
(35,11,'Pollo',0.00,0,1,1),
(36,11,'Jam├│n con Queso',0.00,0,1,2),
(37,11,'Caraotas',0.00,0,1,3),
(38,11,'Carne Molida',0.00,0,1,4),
(39,12,'Yuca',0.00,0,1,1),
(40,12,'Hallaquitas',0.00,0,1,2),
(41,13,'Papas fritas',0.00,0,1,1),
(42,13,'Tost├│n',0.00,0,1,2),
(43,13,'Yuca',0.00,0,1,3),
(44,13,'Hallaquitas',0.00,0,1,4),
(45,13,'Ensalada de gallina',0.00,0,1,5),
(46,13,'Ensalada rallada',0.00,0,1,6),
(47,14,'Papas fritas',0.00,0,1,1),
(48,14,'Tost├│n',0.00,0,1,2),
(49,14,'Yuca',0.00,0,1,3),
(50,14,'Hallaquitas',0.00,0,1,4),
(51,14,'Ensalada de gallina',0.00,0,1,5),
(52,14,'Ensalada rallada',0.00,0,1,6),
(53,15,'Papas fritas',0.00,0,1,1),
(54,15,'Tost├│n',0.00,0,1,2),
(55,15,'Yuca',0.00,0,1,3),
(56,15,'Hallaquitas',0.00,0,1,4),
(57,15,'Ensalada de gallina',0.00,0,1,5),
(58,15,'Ensalada rallada',0.00,0,1,6),
(59,16,'Papas fritas',0.00,0,1,1),
(60,16,'Tost├│n',0.00,0,1,2),
(61,16,'Yuca',0.00,0,1,3),
(62,16,'Hallaquitas',0.00,0,1,4),
(63,16,'Ensalada de gallina',0.00,0,1,5),
(64,16,'Ensalada rallada',0.00,0,1,6),
(65,17,'Res',0.00,0,1,1),
(66,17,'Pollo',0.00,0,1,2),
(67,17,'Cerdo',0.00,0,1,3),
(68,18,'Res',0.00,0,1,1),
(69,18,'Pollo',0.00,0,1,2),
(70,18,'Cerdo',0.00,0,1,3),
(71,19,'Res',0.00,0,1,1),
(72,19,'Pollo',0.00,0,1,2),
(73,19,'Cerdo',0.00,0,1,3),
(74,20,'Res',0.00,0,1,1),
(75,20,'Pollo',0.00,0,1,2),
(76,20,'Cerdo',0.00,0,1,3),
(77,21,'Refresco de vaso',0.00,0,1,1),
(78,21,'Malta',0.00,0,1,2),
(79,21,'Agua Minalba 355 ml',0.00,0,1,3),
(80,22,'Ma├¡z',0.50,0,1,1),
(81,22,'Jam├│n',1.00,0,1,2),
(82,22,'Peperoni',1.00,0,1,3),
(83,22,'Tocineta',1.00,0,1,4),
(84,22,'Champi├▒├│n',1.00,0,1,5),
(85,22,'Cebolla',0.50,0,1,6),
(86,22,'Piment├│n',0.50,0,1,7),
(87,23,'Ma├¡z',0.00,0,1,1),
(88,23,'Jam├│n',0.00,0,1,2),
(89,23,'Peperoni',0.00,0,1,3),
(90,23,'Tocineta',0.00,0,1,4),
(91,23,'Champi├▒├│n',0.00,0,1,5),
(92,23,'Cebolla',0.00,0,1,6),
(93,23,'Piment├│n',0.00,0,1,7),
(94,24,'Ma├¡z',0.50,0,1,1),
(95,24,'Jam├│n',1.00,0,1,2),
(96,24,'Peperoni',1.00,0,1,3),
(97,24,'Tocineta',1.00,0,1,4),
(98,24,'Champi├▒├│n',1.00,0,1,5),
(99,24,'Cebolla',0.50,0,1,6),
(100,24,'Piment├│n',0.50,0,1,7),
(101,25,'Papas fritas',0.00,0,1,1),
(102,25,'Bastones de yuca',0.00,0,1,2),
(103,26,'Papas fritas',0.00,0,1,1),
(104,26,'Bastones de yuca',0.00,0,1,2),
(105,27,'Chorizo',0.00,0,1,1),
(106,27,'Salchicha',0.00,0,1,2),
(107,28,'Fresa',0.00,0,1,1),
(108,28,'Durazno',0.00,0,1,2),
(109,28,'Pi├▒a',0.00,0,1,3),
(110,28,'Ciruela',0.00,0,1,4);
/*!40000 ALTER TABLE `options` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_delivery_events`
--

DROP TABLE IF EXISTS `order_delivery_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_delivery_events` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint(20) unsigned NOT NULL,
  `driver_id` int(10) unsigned DEFAULT NULL,
  `stage` enum('assigned','at_restaurant','on_route','delivered','confirmed','unassigned') NOT NULL,
  `note` varchar(300) DEFAULT NULL,
  `lat` decimal(10,7) DEFAULT NULL,
  `lng` decimal(10,7) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_delivery_events_driver` (`driver_id`),
  KEY `idx_delivery_events_order` (`order_id`,`created_at`),
  CONSTRAINT `fk_delivery_events_driver` FOREIGN KEY (`driver_id`) REFERENCES `drivers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_delivery_events_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_delivery_events`
--

LOCK TABLES `order_delivery_events` WRITE;
/*!40000 ALTER TABLE `order_delivery_events` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_delivery_events` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_item_options`
--

DROP TABLE IF EXISTS `order_item_options`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_item_options` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_item_id` bigint(20) unsigned NOT NULL,
  `group_name` varchar(140) NOT NULL,
  `option_name` varchar(140) NOT NULL,
  `price_delta` decimal(10,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `fk_item_options_item` (`order_item_id`),
  CONSTRAINT `fk_item_options_item` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_item_options`
--

LOCK TABLES `order_item_options` WRITE;
/*!40000 ALTER TABLE `order_item_options` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_item_options` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_items`
--

DROP TABLE IF EXISTS `order_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_items` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint(20) unsigned NOT NULL,
  `product_id` int(10) unsigned DEFAULT NULL,
  `variant_id` int(10) unsigned DEFAULT NULL,
  `product_name` varchar(160) NOT NULL,
  `variant_name` varchar(100) DEFAULT NULL,
  `quantity` int(11) NOT NULL DEFAULT 1,
  `unit_price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `line_total` decimal(12,2) NOT NULL DEFAULT 0.00,
  `notes` varchar(400) DEFAULT NULL,
  `price_breakdown` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`price_breakdown`)),
  PRIMARY KEY (`id`),
  KEY `fk_order_items_order` (`order_id`),
  KEY `fk_order_items_product` (`product_id`),
  KEY `fk_order_items_variant` (`variant_id`),
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_order_items_variant` FOREIGN KEY (`variant_id`) REFERENCES `product_variants` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_items`
--

LOCK TABLES `order_items` WRITE;
/*!40000 ALTER TABLE `order_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_reviews`
--

DROP TABLE IF EXISTS `order_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_reviews` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint(20) unsigned NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `rating_food` tinyint(3) unsigned NOT NULL DEFAULT 5 CHECK (`rating_food` between 1 and 5),
  `rating_service` tinyint(3) unsigned NOT NULL DEFAULT 5 CHECK (`rating_service` between 1 and 5),
  `rating_delivery` tinyint(3) unsigned NOT NULL DEFAULT 5 CHECK (`rating_delivery` between 1 and 5),
  `comment` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_order_review` (`order_id`),
  KEY `idx_oreview_customer` (`customer_id`),
  CONSTRAINT `fk_oreview_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_oreview_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_reviews`
--

LOCK TABLES `order_reviews` WRITE;
/*!40000 ALTER TABLE `order_reviews` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_status_history`
--

DROP TABLE IF EXISTS `order_status_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_status_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint(20) unsigned NOT NULL,
  `status` varchar(40) NOT NULL,
  `note` varchar(300) DEFAULT NULL,
  `created_by` varchar(120) NOT NULL DEFAULT 'Cliente',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_history_order` (`order_id`),
  CONSTRAINT `fk_history_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_status_history`
--

LOCK TABLES `order_status_history` WRITE;
/*!40000 ALTER TABLE `order_status_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_status_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(32) NOT NULL,
  `customer_id` int(10) unsigned DEFAULT NULL,
  `customer_name` varchar(160) NOT NULL,
  `customer_phone` varchar(40) NOT NULL,
  `customer_phone_normalized` varchar(30) NOT NULL,
  `customer_email` varchar(160) DEFAULT NULL,
  `customer_cedula` varchar(30) DEFAULT NULL,
  `order_type` enum('delivery','pickup','dinein') NOT NULL DEFAULT 'delivery',
  `status` enum('pending_confirmation','confirmed','preparing','ready','on_the_way','delivered','cancelled') NOT NULL DEFAULT 'pending_confirmation',
  `payment_status` enum('pending','under_review','verified','rejected','partial') NOT NULL DEFAULT 'pending',
  `subtotal` decimal(12,2) NOT NULL DEFAULT 0.00,
  `delivery_fee` decimal(12,2) NOT NULL DEFAULT 0.00,
  `discount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `total_usd` decimal(12,2) NOT NULL DEFAULT 0.00,
  `exchange_rate` decimal(14,4) NOT NULL DEFAULT 0.0000,
  `total_bs` decimal(16,2) NOT NULL DEFAULT 0.00,
  `delivery_zone_id` int(10) unsigned DEFAULT NULL,
  `delivery_zone_name` varchar(140) DEFAULT NULL,
  `delivery_address` varchar(500) DEFAULT NULL,
  `delivery_reference` varchar(300) DEFAULT NULL,
  `delivery_lat` decimal(10,7) DEFAULT NULL,
  `delivery_lng` decimal(10,7) DEFAULT NULL,
  `driver_id` int(10) unsigned DEFAULT NULL,
  `delivery_status` enum('unassigned','assigned','at_restaurant','on_route','delivered','confirmed') NOT NULL DEFAULT 'unassigned',
  `dinein_table` varchar(40) DEFAULT NULL,
  `dinein_guests` int(11) DEFAULT NULL,
  `requested_time` varchar(80) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `whatsapp_sent` tinyint(1) NOT NULL DEFAULT 0,
  `inventory_deducted` tinyint(1) NOT NULL DEFAULT 0,
  `loyalty_earned` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_orders_status` (`status`),
  KEY `idx_orders_payment` (`payment_status`),
  KEY `idx_orders_created` (`created_at`),
  KEY `idx_orders_phone` (`customer_phone_normalized`),
  KEY `fk_orders_customer` (`customer_id`),
  KEY `fk_orders_zone` (`delivery_zone_id`),
  CONSTRAINT `fk_orders_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_orders_zone` FOREIGN KEY (`delivery_zone_id`) REFERENCES `delivery_zones` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_accounts`
--

DROP TABLE IF EXISTS `payment_accounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_accounts` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `method` enum('pago_movil','zelle','c2p') NOT NULL DEFAULT 'pago_movil',
  `label` varchar(80) NOT NULL DEFAULT '',
  `bank` varchar(120) NOT NULL DEFAULT '',
  `phone` varchar(40) NOT NULL DEFAULT '',
  `cedula` varchar(30) NOT NULL DEFAULT '',
  `holder` varchar(120) NOT NULL DEFAULT '',
  `email` varchar(160) NOT NULL DEFAULT '',
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_payment_accounts_method` (`method`,`active`,`sort_order`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_accounts`
--

LOCK TABLES `payment_accounts` WRITE;
/*!40000 ALTER TABLE `payment_accounts` DISABLE KEYS */;
INSERT INTO `payment_accounts` VALUES
(4,'pago_movil','Cuenta principal','Configurar banco','0412-5887722','Configurar c├®dula/RIF','TORO GALLO','',1,1,'2026-12-08 14:37:22');
/*!40000 ALTER TABLE `payment_accounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_id` bigint(20) unsigned NOT NULL,
  `method` enum('pago_movil','zelle','efectivo_usd','punto_venta','c2p') NOT NULL,
  `account_id` int(10) unsigned DEFAULT NULL,
  `account_label` varchar(120) DEFAULT NULL,
  `amount_usd` decimal(12,2) NOT NULL DEFAULT 0.00,
  `amount_bs` decimal(16,2) NOT NULL DEFAULT 0.00,
  `reference` varchar(120) DEFAULT NULL,
  `bank` varchar(120) DEFAULT NULL,
  `phone` varchar(40) DEFAULT NULL,
  `cedula` varchar(30) DEFAULT NULL,
  `proof_path` varchar(255) DEFAULT NULL,
  `status` enum('pending','under_review','verified','rejected') NOT NULL DEFAULT 'pending',
  `note` varchar(300) DEFAULT NULL,
  `verified_by` int(10) unsigned DEFAULT NULL,
  `verified_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_payments_order` (`order_id`),
  KEY `fk_payments_admin` (`verified_by`),
  CONSTRAINT `fk_payments_admin` FOREIGN KEY (`verified_by`) REFERENCES `admin_users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_payments_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_favorites`
--

DROP TABLE IF EXISTS `product_favorites`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_favorites` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` int(10) unsigned NOT NULL,
  `product_id` int(10) unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_favorite_customer_product` (`customer_id`,`product_id`),
  KEY `idx_fav_customer` (`customer_id`),
  KEY `idx_fav_product` (`product_id`),
  CONSTRAINT `fk_fav_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_fav_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_favorites`
--

LOCK TABLES `product_favorites` WRITE;
/*!40000 ALTER TABLE `product_favorites` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_favorites` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_ingredients`
--

DROP TABLE IF EXISTS `product_ingredients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_ingredients` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `product_id` int(10) unsigned NOT NULL,
  `variant_id` int(10) unsigned DEFAULT NULL,
  `inventory_item_id` int(10) unsigned NOT NULL,
  `quantity` decimal(12,4) NOT NULL DEFAULT 0.0000,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_recipe` (`product_id`,`variant_id`,`inventory_item_id`),
  KEY `fk_recipe_variant` (`variant_id`),
  KEY `fk_recipe_item` (`inventory_item_id`),
  CONSTRAINT `fk_recipe_item` FOREIGN KEY (`inventory_item_id`) REFERENCES `inventory_items` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_recipe_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_recipe_variant` FOREIGN KEY (`variant_id`) REFERENCES `product_variants` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=288 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_ingredients`
--

LOCK TABLES `product_ingredients` WRITE;
/*!40000 ALTER TABLE `product_ingredients` DISABLE KEYS */;
INSERT INTO `product_ingredients` VALUES
(1,1,NULL,1,0.0800),
(2,1,NULL,3,0.0300),
(3,2,NULL,1,0.0800),
(4,2,NULL,6,0.0800),
(5,2,NULL,3,0.0200),
(6,3,NULL,1,0.0800),
(7,3,NULL,3,0.0400),
(8,3,NULL,6,0.0400),
(9,3,NULL,5,0.0400),
(10,4,NULL,1,0.0800),
(11,4,NULL,7,0.0800),
(12,4,NULL,3,0.0200),
(13,5,NULL,2,0.0600),
(14,5,NULL,3,0.0300),
(15,5,NULL,28,0.0200),
(16,6,NULL,2,0.0600),
(17,6,NULL,6,0.0700),
(18,6,NULL,28,0.0200),
(19,7,NULL,2,0.0600),
(20,7,NULL,6,0.0400),
(21,7,NULL,9,0.0400),
(22,7,NULL,3,0.0200),
(23,7,NULL,28,0.0200),
(24,8,NULL,2,0.0600),
(25,8,NULL,3,0.0400),
(26,8,NULL,6,0.0400),
(27,8,NULL,5,0.0400),
(28,8,NULL,28,0.0200),
(29,9,NULL,2,0.1200),
(30,9,NULL,3,0.0500),
(31,9,NULL,28,0.0400),
(32,10,NULL,2,0.2400),
(33,10,NULL,3,0.0800),
(34,10,NULL,28,0.0600),
(35,11,NULL,2,0.6000),
(36,11,NULL,3,0.1800),
(37,11,NULL,28,0.1500),
(38,11,NULL,29,1.0000),
(39,12,NULL,25,1.0000),
(40,12,NULL,8,0.0400),
(41,12,NULL,3,0.0300),
(42,12,NULL,20,1.0000),
(43,12,NULL,26,0.0500),
(44,12,NULL,11,0.1200),
(45,12,NULL,28,0.0300),
(46,13,NULL,25,1.0000),
(47,13,NULL,8,0.0400),
(48,13,NULL,3,0.0300),
(49,13,NULL,20,1.0000),
(50,13,NULL,5,0.0700),
(51,13,NULL,26,0.0500),
(52,13,NULL,11,0.1200),
(53,13,NULL,28,0.0300),
(54,14,NULL,25,1.0000),
(55,14,NULL,7,0.1000),
(56,14,NULL,27,0.0300),
(57,15,NULL,25,2.0000),
(58,15,NULL,7,0.1600),
(59,15,NULL,26,0.0800),
(60,15,NULL,27,0.0400),
(61,15,NULL,11,0.2000),
(62,15,NULL,28,0.0400),
(63,16,NULL,2,0.1000),
(64,16,NULL,20,2.0000),
(65,16,NULL,39,0.0400),
(66,16,NULL,21,0.0800),
(67,17,NULL,2,0.1000),
(68,17,NULL,21,0.0800),
(69,17,NULL,38,0.0200),
(70,18,NULL,2,0.1000),
(71,18,NULL,21,0.0800),
(72,18,NULL,22,0.0500),
(73,19,NULL,23,0.0800),
(74,19,NULL,21,0.1500),
(75,20,NULL,23,0.0800),
(76,20,NULL,21,0.1500),
(77,21,NULL,23,0.0800),
(78,21,NULL,21,0.1500),
(79,21,NULL,35,0.0500),
(80,22,NULL,23,0.0800),
(81,22,NULL,21,0.1500),
(82,22,NULL,38,0.0200),
(83,23,NULL,24,0.0500),
(84,23,NULL,21,0.1500),
(85,24,NULL,2,0.1000),
(86,24,NULL,3,0.0500),
(87,24,NULL,28,0.0400),
(88,25,NULL,2,0.0600),
(89,25,NULL,3,0.0400),
(90,25,NULL,28,0.0300),
(91,26,NULL,5,0.1000),
(92,26,NULL,26,0.0800),
(93,26,NULL,1,0.0600),
(94,27,NULL,14,0.2000),
(95,27,NULL,8,0.0300),
(96,27,NULL,5,0.0600),
(97,27,NULL,6,0.0500),
(98,27,NULL,26,0.0600),
(99,28,NULL,14,0.2000),
(100,28,NULL,6,0.1200),
(101,28,NULL,9,0.1000),
(102,28,NULL,13,0.1000),
(103,29,NULL,14,0.2000),
(104,29,NULL,5,0.1000),
(105,29,NULL,26,0.0800),
(106,30,NULL,15,0.1800),
(107,30,NULL,10,0.1000),
(108,30,NULL,3,0.0300),
(109,30,NULL,25,1.0000),
(110,31,NULL,5,0.1800),
(111,31,NULL,14,0.1800),
(112,31,NULL,13,0.1000),
(113,31,NULL,3,0.0300),
(114,31,NULL,35,0.0500),
(115,32,NULL,5,0.2000),
(116,32,NULL,14,0.1500),
(117,32,NULL,26,0.0600),
(118,32,NULL,13,0.1000),
(119,32,NULL,3,0.0300),
(120,32,NULL,28,0.0500),
(121,33,NULL,18,0.1800),
(122,33,NULL,14,0.1500),
(123,33,NULL,13,0.1200),
(124,33,NULL,26,0.0600),
(125,33,NULL,28,0.0400),
(126,34,NULL,14,0.7000),
(127,34,NULL,5,0.3000),
(128,34,NULL,6,0.2500),
(129,34,NULL,29,1.0000),
(130,35,NULL,17,0.2900),
(131,35,NULL,19,0.4000),
(132,35,NULL,18,0.3000),
(133,35,NULL,16,3.0000),
(134,35,NULL,12,0.1500),
(135,35,NULL,13,0.1000),
(136,35,NULL,11,0.1500),
(137,35,NULL,4,0.0600),
(138,35,NULL,26,0.0800),
(139,35,NULL,20,1.0000),
(140,35,NULL,28,0.0500),
(141,36,NULL,17,0.2900),
(142,36,NULL,19,0.3000),
(143,36,NULL,18,0.3000),
(144,36,NULL,16,2.0000),
(145,36,NULL,4,0.0600),
(146,36,NULL,26,0.0800),
(147,37,NULL,17,0.2900),
(148,37,NULL,5,0.2500),
(149,37,NULL,18,0.3000),
(150,37,NULL,16,1.0000),
(151,37,NULL,4,0.0500),
(152,37,NULL,2,0.0600),
(153,38,NULL,17,0.2900),
(154,38,NULL,18,0.3000),
(155,38,NULL,16,2.0000),
(156,38,NULL,4,0.0500),
(157,38,NULL,2,0.0600),
(158,39,NULL,17,0.2900),
(159,39,NULL,16,1.0000),
(160,40,NULL,25,3.0000),
(161,40,NULL,8,0.0600),
(162,40,NULL,3,0.0400),
(163,40,NULL,20,1.0000),
(164,40,NULL,5,0.0800),
(165,40,NULL,26,0.0600),
(166,41,NULL,25,3.0000),
(167,41,NULL,8,0.0600),
(168,41,NULL,3,0.0500),
(169,41,NULL,20,2.0000),
(170,41,NULL,5,0.1000),
(171,41,NULL,26,0.1000),
(172,41,NULL,2,0.0600),
(173,42,NULL,25,1.0000),
(174,42,NULL,27,0.0300),
(175,42,NULL,16,1.0000),
(176,43,NULL,25,1.0000),
(177,43,NULL,6,0.1200),
(178,43,NULL,3,0.0300),
(179,43,NULL,8,0.0300),
(180,43,NULL,26,0.0400),
(181,43,NULL,27,0.0200),
(182,44,NULL,25,1.0000),
(183,44,NULL,6,0.1500),
(184,44,NULL,5,0.0800),
(185,44,NULL,3,0.0400),
(186,44,NULL,8,0.0300),
(187,44,NULL,20,1.0000),
(188,44,NULL,26,0.0500),
(189,44,NULL,11,0.1200),
(190,44,NULL,28,0.0300),
(191,45,NULL,25,1.0000),
(192,45,NULL,6,0.1800),
(193,45,NULL,5,0.1000),
(194,45,NULL,18,0.0800),
(195,45,NULL,3,0.0500),
(196,45,NULL,8,0.0400),
(197,45,NULL,20,1.0000),
(198,45,NULL,26,0.0500),
(199,45,NULL,11,0.1200),
(200,45,NULL,28,0.0300),
(201,46,NULL,25,1.0000),
(202,46,NULL,6,0.1200),
(203,46,NULL,3,0.0300),
(204,46,NULL,26,0.0400),
(205,47,NULL,25,3.0000),
(206,47,NULL,6,0.3600),
(207,47,NULL,3,0.0900),
(208,47,NULL,26,0.1200),
(209,47,NULL,30,3.0000),
(210,48,NULL,25,3.0000),
(211,48,NULL,16,3.0000),
(212,48,NULL,27,0.0600),
(213,49,NULL,2,0.2000),
(214,49,NULL,3,0.1200),
(215,49,NULL,27,0.0500),
(216,50,NULL,2,0.2000),
(217,50,NULL,3,0.1500),
(218,50,NULL,27,0.0500),
(219,51,NULL,5,0.1500),
(220,51,NULL,26,0.0600),
(221,51,NULL,11,0.1500),
(222,51,NULL,28,0.0400),
(223,51,NULL,27,0.0300),
(224,52,NULL,5,0.2000),
(225,52,NULL,26,0.0600),
(226,52,NULL,11,0.1500),
(227,52,NULL,28,0.0500),
(228,52,NULL,27,0.0300),
(229,53,NULL,11,0.4000),
(230,53,NULL,16,2.0000),
(231,53,NULL,4,0.0500),
(232,53,NULL,27,0.0300),
(233,53,NULL,28,0.0500),
(234,54,NULL,12,0.2000),
(235,55,NULL,12,0.2000),
(236,55,NULL,28,0.0400),
(237,56,NULL,11,0.2000),
(238,56,NULL,28,0.0400),
(239,57,NULL,13,0.1800),
(240,57,NULL,28,0.0300),
(241,58,NULL,1,0.0600),
(242,59,NULL,4,0.0800),
(243,60,NULL,16,2.0000),
(244,61,NULL,1,0.0800),
(245,62,NULL,2,0.0600),
(246,62,NULL,3,0.0400),
(247,62,NULL,28,0.0300),
(248,63,NULL,26,0.0800),
(249,64,NULL,5,0.0600),
(250,64,NULL,11,0.0600),
(251,64,NULL,26,0.0400),
(252,65,NULL,26,0.0500),
(253,65,NULL,27,0.0200),
(254,66,NULL,21,0.2000),
(255,66,NULL,38,0.0200),
(256,67,NULL,21,0.1000),
(257,67,NULL,20,1.0000),
(258,67,NULL,38,0.0500),
(259,68,NULL,35,0.1500),
(260,68,NULL,21,0.1000),
(261,68,NULL,38,0.0200),
(262,68,NULL,37,0.1000),
(263,69,NULL,34,1.0000),
(264,69,NULL,37,0.1000),
(265,70,NULL,34,0.2000),
(266,70,NULL,21,0.1000),
(267,70,NULL,38,0.0300),
(268,71,NULL,34,0.2000),
(269,71,NULL,21,0.1000),
(270,71,NULL,35,0.0600),
(271,71,NULL,38,0.0300),
(272,72,NULL,35,0.1500),
(273,72,NULL,34,0.1000),
(274,72,NULL,37,0.1200),
(275,73,NULL,21,0.2000),
(276,73,NULL,36,0.0500),
(277,73,NULL,38,0.0200),
(278,73,NULL,37,0.1000),
(279,74,NULL,30,1.0000),
(280,75,NULL,21,0.2000),
(281,76,NULL,37,0.1000),
(282,77,NULL,37,0.1000),
(283,78,NULL,31,1.0000),
(284,79,NULL,32,1.0000),
(285,80,NULL,33,1.0000),
(286,81,NULL,33,1.0000),
(287,82,NULL,33,1.0000);
/*!40000 ALTER TABLE `product_ingredients` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_reviews`
--

DROP TABLE IF EXISTS `product_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_reviews` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `product_id` int(10) unsigned NOT NULL,
  `customer_id` int(10) unsigned NOT NULL,
  `order_id` bigint(20) unsigned DEFAULT NULL,
  `rating` tinyint(3) unsigned NOT NULL DEFAULT 5 CHECK (`rating` between 1 and 5),
  `comment` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `fk_review_order` (`order_id`),
  KEY `idx_review_product` (`product_id`),
  KEY `idx_review_customer` (`customer_id`),
  CONSTRAINT `fk_review_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_review_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_review_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_reviews`
--

LOCK TABLES `product_reviews` WRITE;
/*!40000 ALTER TABLE `product_reviews` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_variants`
--

DROP TABLE IF EXISTS `product_variants`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_variants` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `product_id` int(10) unsigned NOT NULL,
  `name` varchar(100) NOT NULL,
  `price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `fk_variants_product` (`product_id`),
  CONSTRAINT `fk_variants_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=40 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_variants`
--

LOCK TABLES `product_variants` WRITE;
/*!40000 ALTER TABLE `product_variants` DISABLE KEYS */;
INSERT INTO `product_variants` VALUES
(1,49,'Peque├▒a',3.50,1,1),
(2,49,'Grande',5.99,0,2),
(3,50,'Peque├▒a',5.50,1,1),
(4,50,'Grande',8.99,0,2),
(5,63,'Peque├▒a',1.80,1,1),
(6,63,'Mediana',2.90,0,2),
(7,63,'Grande',5.50,0,3),
(8,64,'Peque├▒a',2.50,1,1),
(9,64,'Mediana',4.50,0,2),
(10,64,'Grande',6.50,0,3),
(11,65,'Peque├▒a',1.50,1,1),
(12,65,'Mediana',2.99,0,2),
(13,65,'Grande',4.50,0,3),
(14,66,'Raci├│n',2.00,1,1),
(15,66,'Unidad',3.00,0,2),
(16,67,'Raci├│n',2.50,1,1),
(17,67,'Unidad',4.00,0,2),
(18,68,'Fresa',2.50,0,1),
(19,68,'Mora',2.50,0,2),
(20,68,'Lechoza',2.00,0,3),
(21,68,'Mel├│n',2.00,0,4),
(22,68,'Pi├▒a',2.00,0,5),
(23,68,'Mango',1.50,1,6),
(24,70,'Peque├▒a',2.00,1,1),
(25,70,'Grande',3.00,0,2),
(26,72,'Sin licor',5.99,1,1),
(27,72,'Con licor',7.99,0,2),
(28,74,'2 Lts',3.95,0,1),
(29,74,'1.50 Lts',3.50,0,2),
(30,74,'1 Lt',2.50,0,3),
(31,74,'1.25 Lts',1.75,0,4),
(32,74,'Lata',1.80,0,5),
(33,74,'Botella',1.00,1,6),
(34,74,'Vaso',0.95,0,7),
(35,78,'Retornable',0.70,1,1),
(36,78,'1.50 Lts',4.00,0,2),
(37,79,'355 ml',1.20,1,1),
(38,79,'600 ml',1.60,0,2),
(39,79,'1.50 Lts',2.95,0,3);
/*!40000 ALTER TABLE `product_variants` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `category_id` int(10) unsigned NOT NULL,
  `name` varchar(160) NOT NULL,
  `slug` varchar(180) NOT NULL,
  `description` text DEFAULT NULL,
  `base_price` decimal(10,2) NOT NULL DEFAULT 0.00,
  `emoji` varchar(24) NOT NULL DEFAULT '?´©Å',
  `badge` varchar(60) DEFAULT NULL,
  `available` tinyint(1) NOT NULL DEFAULT 1,
  `featured` tinyint(1) NOT NULL DEFAULT 0,
  `prep_minutes` int(11) NOT NULL DEFAULT 20,
  `pricing_rule` varchar(40) NOT NULL DEFAULT 'standard',
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `fk_products_category` (`category_id`),
  CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=93 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES
(1,1,'Arepa Sencilla','arepa-sencilla','Arepa de ma├¡z reci├®n hecha con el relleno que elijas.',1.80,'­ƒ½ô',NULL,1,0,10,'standard',1,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(2,1,'Arepa Mechada','arepa-mechada','Carne mechada guisada y queso, dentro de una arepa bien asada.',3.00,'­ƒ½ô',NULL,1,0,12,'standard',2,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(3,1,'Arepa Operada','arepa-operada','Elige tu sabor base y s├║male los sabores que quieras. Tres sabores adicionales por $2.50.',5.95,'­ƒöÑ','La consentida',1,1,15,'standard',3,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(4,1,'Arepa de Pernil','arepa-de-pernil','Pernil criollo y queso. Tambi├®n puedes operarla con sabores adicionales.',2.95,'­ƒ½ô',NULL,1,0,12,'standard',4,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(5,2,'Empanada Sencilla','empanada-sencilla','Empanada criolla frita al momento con el relleno que elijas.',1.20,'­ƒÑƒ',NULL,1,0,8,'standard',5,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(6,2,'Empanada Mechada','empanada-mechada','Rellena de carne mechada, sabrosa y bien criolla.',2.95,'­ƒÑƒ',NULL,1,0,10,'standard',6,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(7,2,'Empanada Pabell├│n','empanada-pabellon','Carne mechada, caraotas y queso: pabell├│n criollo en empanada.',3.99,'­ƒÑƒ',NULL,1,0,12,'standard',7,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(8,2,'Empanada Operada','empanada-operada','Una empanada bien cargada: sabor base + adicionales. Tres sabores adicionales por $2.50.',5.95,'­ƒöÑ',NULL,1,1,14,'standard',8,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(9,2,'Combo 1 de Empanadas','combo-1-de-empanadas','2 empanadas + bebida. Elige los dos rellenos y tu bebida.',2.00,'­ƒÑƒ',NULL,1,0,12,'standard',9,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(10,2,'Combo 2 de Empanadas','combo-2-de-empanadas','4 empanadas criollas. Elige los sabores de la casa.',3.99,'­ƒÑƒ',NULL,1,0,15,'standard',10,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(11,2,'Combo 3 de Empanadas','combo-3-de-empanadas','10 empanadas criollas + refresco de 1.5 Lts. Perfecto para la mesa.',10.99,'­ƒÄë','Para compartir',1,0,25,'standard',11,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(12,3,'S├índwich a la Canasta','sandwich-a-la-canasta','Jam├│n, queso, huevo, vegetales, salsa y papas fritas.',3.50,'­ƒÑ¬',NULL,1,0,15,'standard',12,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(13,3,'S├índwich Especial','sandwich-especial','La versi├│n completa: jam├│n, queso, huevo, pollo, vegetales, salsa y papas fritas.',4.50,'­ƒÑ¬',NULL,1,0,18,'standard',13,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(14,3,'S├índwich Pernil Criollo','sandwich-pernil-criollo','Pernil criollo y guasacaca en pan suave.',4.50,'­ƒÑ¬',NULL,1,0,15,'standard',14,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(15,3,'S├índwich Pernil Pep├│n','sandwich-pernil-pepon','Pernil, vegetales, guasacaca y papas fritas. Para los que vienen con hambre.',9.99,'­ƒææ','Bien pep├│n',1,0,20,'standard',15,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(16,4,'Panquecas Huevo y Tocino','panquecas-huevo-y-tocino','3 panquecas acompa├▒adas de huevo y tocineta.',2.80,'­ƒÑ×',NULL,1,0,15,'standard',16,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(17,4,'Panquecas Miel y Mantequilla','panquecas-miel-y-mantequilla','3 panquecas acompa├▒adas de miel y mantequilla.',2.50,'­ƒÑ×',NULL,1,0,12,'standard',17,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(18,4,'Panquecas Nutella','panquecas-nutella','3 panquecas con Nutella.',3.90,'­ƒÑ×',NULL,1,1,12,'standard',18,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(19,4,'Avena en Hojuelas','avena-en-hojuelas','Plato de avena acompa├▒ado de hojuelas.',2.50,'­ƒÑú',NULL,1,0,10,'standard',19,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(20,4,'Avena con Canela','avena-con-canela','Plato de avena con canela.',2.80,'­ƒÑú',NULL,1,0,10,'standard',20,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(21,4,'Avena con Frutas','avena-con-frutas','Plato de avena acompa├▒ado de frutas.',2.80,'­ƒÑú',NULL,1,0,10,'standard',21,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(22,4,'Avena con Cacao','avena-con-cacao','Plato de avena con cacao.',2.90,'­ƒÑú',NULL,1,0,10,'standard',22,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(23,4,'Corn Flakes','corn-flakes','Taza de Corn Flakes con leche.',1.80,'­ƒÑú',NULL,1,0,5,'standard',23,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(24,4,'Pastelitos (5 unidades)','pastelitos-5-unidades','5 pastelitos rellenos de queso.',2.50,'­ƒÑƒ',NULL,1,0,10,'standard',24,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(25,4,'Pastelito Pep├│n','pastelito-pepon','Pastelito relleno de queso, bien pep├│n.',2.40,'­ƒÑƒ',NULL,1,0,8,'standard',25,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(26,5,'Sopa de Pollo','sopa-de-pollo','Sopa de pollo acompa├▒ada de arepa.',2.95,'­ƒì▓',NULL,1,0,15,'standard',26,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(27,5,'Arroz Toro Gallo','arroz-toro-gallo','Arroz frito con jam├│n, pollo y carne, salteado con vegetales.',4.90,'­ƒìø',NULL,1,1,20,'standard',27,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(28,5,'Pabell├│n Criollo','pabellon-criollo','Tradicional pabell├│n venezolano.',6.80,'­ƒìø',NULL,1,0,20,'standard',28,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(29,5,'Arroz Asi├ítico','arroz-asiatico','Arroz frito sazonado con vegetales y pollo.',4.49,'­ƒìÜ',NULL,1,0,18,'standard',29,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(30,5,'Pasta a la Bolo├▒esa','pasta-a-la-bolonesa','Pasta con carne molida en salsa de tomate y queso; acompa├▒ada de pan.',4.49,'­ƒìØ',NULL,1,0,18,'standard',30,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(31,5,'Pollo en Salsa','pollo-en-salsa','Jugoso pollo guisado acompa├▒ado de arroz, tajadas con queso y un vaso de jugo.',4.49,'­ƒìù',NULL,1,0,20,'standard',31,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(32,5,'Pollo Empanizado','pollo-empanizado','3 piezas de pollo a la broaster, arroz, ensalada rallada y tajadas con queso.',4.49,'­ƒìù',NULL,1,0,20,'standard',32,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(33,5,'Chuleta de Cerdo','chuleta-de-cerdo','1 chuleta, arroz, tostones y ensalada.',4.49,'­ƒìû',NULL,1,0,20,'standard',33,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(34,5,'Combo Almuerzos','combo-almuerzos','4 almuerzos + 1 refresco de 2 Lts. Consulta las opciones del d├¡a por WhatsApp.',16.99,'­ƒì▒','4 personas',1,0,30,'standard',34,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(35,6,'Parrilla Pepona','parrilla-pepona','290 grs de solomo, 400 grs de milanesa de pollo, 300 grs de pulpa de cerdo, 3 chorizos + yuca o hallaquita, tost├│n, papas fritas, queso en cuadros, ensalada rallada, huevo sancochado y guasacaca.',37.99,'­ƒöÑ','La m├ís pedida',1,1,40,'standard',35,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(36,6,'Parrilla Especial','parrilla-especial','290 grs de solomo, 300 grs de milanesa de pollo, 300 grs de pulpa de cerdo, 2 chorizos + teque├▒os, queso en cuadros, ensalada rallada, guasacaca + 2 contornos.',28.99,'­ƒÑ®',NULL,1,0,35,'standard',36,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(37,6,'Parrilla Torogallo','parrilla-torogallo','290 grs de solomo, 1/4 de pollo asado, 300 grs de pulpa de cerdo, 1 chorizo, teque├▒os, queso en cuadros, guasacaca + 2 contornos.',25.99,'­ƒÉé',NULL,1,0,35,'standard',37,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(38,6,'Parrilla Argentina','parrilla-argentina','290 grs de solomo, 300 grs de pulpa de cerdo, 2 chorizos, teque├▒os, queso en cuadros, guasacaca + 2 contornos.',20.99,'­ƒÑ®',NULL,1,0,35,'standard',38,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(39,6,'Parrilla Venezolana','parrilla-venezolana','290 grs de solomo, 1 chorizo, acompa├▒ada de 2 contornos (papas fritas, tost├│n, yuca, hallaquitas, ensalada de gallina o rallada).',14.99,'­ƒÑ®',NULL,1,0,30,'standard',39,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(40,7,'Club House Sencillo','club-house-sencillo','Club house tradicional.',7.99,'­ƒÑ¬',NULL,1,0,20,'standard',40,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(41,7,'Club House Torogallo','club-house-torogallo','Club house tradicional acompa├▒ado de ensalada de gallina, queso en cuadros, teque├▒os y huevo sancochado.',11.99,'­ƒææ',NULL,1,1,25,'standard',41,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(42,7,'Perro Caliente','perro-caliente','Perro caliente cl├ísico con sus salsas.',1.50,'­ƒî¡',NULL,1,0,8,'standard',42,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(43,7,'Hamburguesa Sencilla','hamburguesa-sencilla','1 prote├¡na (res, pollo o cerdo), queso amarillo Kraft, jam├│n, vegetales y salsa.',3.50,'­ƒìö',NULL,1,0,15,'standard',43,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(44,7,'Hamburguesa Doble','hamburguesa-doble','2 prote├¡nas (res, pollo o cerdo), huevo, queso amarillo Kraft, jam├│n, vegetales, salsa y papas fritas.',6.50,'­ƒìö',NULL,1,0,18,'standard',44,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(45,7,'Hamburguesa Triple','hamburguesa-triple','3 prote├¡nas (res, pollo o cerdo), queso amarillo Kraft, jam├│n, vegetales, salsa, huevo y papas fritas.',6.99,'­ƒìö','Triple sabor',1,0,20,'standard',45,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(46,7,'Combo 1 ┬À Hamburguesa + Refresco','combo-1-hamburguesa-refresco','1 hamburguesa + 1 refresco.',3.50,'­ƒìö',NULL,1,0,15,'standard',46,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(47,7,'Combo 2 ┬À 3 Hamburguesas','combo-2-3-hamburguesas','3 hamburguesas + 3 vasos de refresco.',8.99,'­ƒìö',NULL,1,0,25,'standard',47,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(48,7,'Combo 3 ┬À 3 Perros','combo-3-3-perros','3 perros calientes + 1 vaso de refresco.',4.50,'­ƒî¡',NULL,1,0,18,'standard',48,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(49,8,'Pizza Cl├ísica','pizza-clasica','Salsa + queso. Elige el tama├▒o y agr├®gale ingredientes si quieres.',3.50,'­ƒìò',NULL,1,0,20,'standard',49,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(50,8,'Pizza Especial','pizza-especial','Salsa + queso + 4 ingredientes a tu gusto. Los adicionales se cobran seg├║n el ingrediente.',5.50,'­ƒìò','4 ingredientes',1,1,25,'standard',50,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(51,9,'Cajita Pepona 1','cajita-pepona-1','150 grs de tender + ensalada rallada + papas fritas o bastones de yuca + salsa t├írtara y de tomate.',4.99,'­ƒìù',NULL,1,0,18,'standard',51,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(52,9,'Cajita Pepona 2','cajita-pepona-2','4 piezas de pollo + ensalada rallada + papas fritas o bastones de yuca + salsa t├írtara y de tomate.',4.99,'­ƒìù',NULL,1,0,20,'standard',52,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(53,9,'Choripapa Cl├ísico','choripapa-clasico','400 grs de papas naturales + 200 grs de chorizo o salchicha + queso de a├▒o + salsas.',4.25,'­ƒìƒ',NULL,1,1,20,'standard',53,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(54,10,'Raci├│n de Yuca','racion-de-yuca','Yuca sancochada, lista para acompa├▒ar.',1.80,'­ƒìá',NULL,1,0,12,'standard',54,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(55,10,'Raci├│n de Yuca Frita','racion-de-yuca-frita','Bastones de yuca fritos, dorados por fuera y suaves por dentro.',2.50,'­ƒìƒ',NULL,1,0,15,'standard',55,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(56,10,'Papas Fritas','papas-fritas','Papas fritas crocantes.',2.95,'­ƒìƒ',NULL,1,0,12,'standard',56,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(57,10,'Tostones','tostones','Tostones de pl├ítano bien criollos.',2.50,'­ƒìî',NULL,1,0,12,'standard',57,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(58,10,'Hallaquitas por unidad','hallaquitas-por-unidad','Hallaquita de ma├¡z, por unidad.',0.60,'­ƒî¢',NULL,1,0,10,'standard',58,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(59,10,'Raci├│n de Queso a la Plancha','racion-de-queso-a-la-plancha','Queso a la plancha, dorado y sabroso.',1.95,'­ƒºÇ',NULL,1,0,8,'standard',59,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(60,10,'Raci├│n de Chorizo','racion-de-chorizo','Chorizo a la parrilla.',4.50,'­ƒî¡',NULL,1,0,12,'standard',60,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(61,10,'Raci├│n de Arepa','racion-de-arepa','Arepa de ma├¡z reci├®n asada.',1.50,'­ƒ½ô',NULL,1,0,8,'standard',61,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(62,10,'Teque├▒os','tequenos','Teque├▒os crujientes rellenos de queso.',2.50,'­ƒºÇ',NULL,1,0,12,'standard',62,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(63,10,'Ensalada Rallada','ensalada-rallada','Zanahoria y repollo rallados, frescos. Elige el tama├▒o.',1.80,'­ƒÑù',NULL,1,0,8,'standard',63,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(64,10,'Ensalada de Gallina','ensalada-de-gallina','Ensalada de gallina criolla. Elige el tama├▒o.',2.50,'­ƒÑù',NULL,1,0,10,'standard',64,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(65,10,'Guasacaca','guasacaca','Guasacaca de la casa. Elige el tama├▒o.',1.50,'­ƒÑæ',NULL,1,0,5,'standard',65,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(66,10,'Yogur','yogur','Yogur fr├¡o. Elige presentaci├│n y sabor.',2.00,'­ƒÑø',NULL,1,0,5,'standard',66,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(67,10,'Quesillo','quesillo','Quesillo venezolano. Elige raci├│n o unidad.',2.50,'­ƒì«',NULL,1,0,5,'standard',67,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(68,11,'Batido','batido','Batido natural de fruta. Elige tu sabor.',1.50,'­ƒÑñ',NULL,1,1,8,'standard',68,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(69,11,'Coco Fr├¡o','coco-frio','Coco fr├¡o natural.',1.00,'­ƒÑÑ',NULL,1,0,5,'standard',69,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(70,11,'Cocada Venezolana','cocada-venezolana','Cocada criolla. Elige peque├▒a o grande.',2.00,'­ƒÑÑ',NULL,1,0,8,'standard',70,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(71,11,'Cocada Torogallo','cocada-torogallo','Cocada con frutas de la casa.',3.50,'­ƒÑÑ','Con frutas',1,0,10,'standard',71,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(72,11,'Pi├▒a Colada Pepona','pina-colada-pepona','Pi├▒a colada con topping. Elige sin licor o con licor.',5.99,'­ƒìì','Con topping',1,1,10,'standard',72,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(73,11,'Chocoreo','chocoreo','Chocolate con Oreo.',3.00,'­ƒì½',NULL,1,0,10,'standard',73,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(74,12,'Refresco','refresco','Elige tu presentaci├│n.',3.95,'­ƒÑñ',NULL,1,0,2,'standard',74,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(75,12,'Yukery','yukery','Yukery fr├¡o.',1.80,'­ƒºâ',NULL,1,0,2,'standard',75,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(76,12,'Lipton','lipton','T├® Lipton fr├¡o.',2.95,'­ƒºï',NULL,1,0,2,'standard',76,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(77,12,'Gatorade','gatorade','Gatorade para recargar.',3.20,'­ƒÑñ',NULL,1,0,2,'standard',77,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(78,12,'Malta','malta','Malta retornable o de 1.50 Lts.',0.70,'­ƒì║',NULL,1,0,2,'standard',78,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(79,12,'Agua Minalba','agua-minalba','Agua mineral Minalba. Elige tu presentaci├│n.',1.20,'­ƒÆº',NULL,1,0,1,'standard',79,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(80,12,'Cerveza Polar Pilsen','cerveza-polar-pilsen','Cerveza Polar Pilsen bien fr├¡a.',1.25,'­ƒì║',NULL,1,0,1,'standard',80,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(81,12,'Cerveza Polar Light','cerveza-polar-light','Cerveza Polar Light bien fr├¡a.',1.25,'­ƒì║',NULL,1,0,1,'standard',81,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(82,12,'Cerveza Solera','cerveza-solera','Cerveza Solera bien fr├¡a.',1.50,'­ƒì╗',NULL,1,0,1,'standard',82,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(83,13,'Ron 029','ron-029','Botella Ron 029.',3.00,'­ƒÑâ',NULL,1,0,2,'standard',83,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(84,13,'Ron Ronaldo','ron-ronaldo','Botella Ron Ronaldo.',3.00,'­ƒÑâ',NULL,1,0,2,'standard',84,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(85,13,'Dragon','dragon','Botella Dragon.',3.99,'­ƒÉë',NULL,1,0,2,'standard',85,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(86,13,'Superior','superior','Botella Superior.',4.99,'­ƒÑâ',NULL,1,0,2,'standard',86,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(87,13,'An├¡s Rumbero','anis-rumbero','Botella An├¡s Rumbero.',5.99,'­ƒÑâ',NULL,1,0,2,'standard',87,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(88,13,'Mal Portada','mal-portada','Botella Mal Portada.',5.99,'­ƒÑâ',NULL,1,0,2,'standard',88,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(89,13,'Don Diego','don-diego','Botella Don Diego.',6.99,'­ƒÑâ',NULL,1,0,2,'standard',89,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(90,13,'12 Caballeros','12-caballeros','Botella 12 Caballeros.',6.99,'­ƒÑâ',NULL,1,0,2,'standard',90,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(91,13,'Vodka Gordons','vodka-gordons','Vodka Gordons.',14.99,'­ƒì©',NULL,1,0,2,'standard',91,'2026-12-08 14:35:21','2026-12-08 14:35:21'),
(92,13,'Cattos','cattos','Botella Cattos.',24.99,'­ƒÑâ',NULL,1,0,2,'standard',92,'2026-12-08 14:35:21','2026-12-08 14:35:21');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `settings`
--

DROP TABLE IF EXISTS `settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `settings` (
  `setting_key` varchar(80) NOT NULL,
  `setting_value` longtext DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `settings`
--

LOCK TABLES `settings` WRITE;
/*!40000 ALTER TABLE `settings` DISABLE KEYS */;
INSERT INTO `settings` VALUES
('address','Autopista Centro-Occidental Cimarr├│n Andresote, v├¡a de servicio, frente al elevado de Yaritagua, Municipio Pe├▒a, Yaracuy, Venezuela.','2026-12-08 14:35:20'),
('announcement','Delivery Yaritagua ┬À Retiro Express ┬À Pago M├│vil, Zelle y punto de venta','2026-12-08 14:35:20'),
('business_hours','{\"mon\":{\"open\":\"07:00\",\"close\":\"23:00\",\"closed\":false},\"tue\":{\"open\":\"07:00\",\"close\":\"23:00\",\"closed\":false},\"wed\":{\"open\":\"07:00\",\"close\":\"23:00\",\"closed\":false},\"thu\":{\"open\":\"07:00\",\"close\":\"23:00\",\"closed\":false},\"fri\":{\"open\":\"07:00\",\"close\":\"00:00\",\"closed\":false},\"sat\":{\"open\":\"07:00\",\"close\":\"00:00\",\"closed\":false},\"sun\":{\"open\":\"07:00\",\"close\":\"23:00\",\"closed\":false}}','2026-12-08 14:35:20'),
('business_name','TORO GALLO','2026-12-08 14:35:20'),
('delivery_enabled','1','2026-12-08 14:35:20'),
('delivery_fee_note','Tarifa calculada seg├║n tu zona.','2026-12-08 14:35:20'),
('delivery_min_order','0.00','2026-12-08 14:36:43'),
('delivery_note','Delivery en Yaritagua y zonas cercanas. Coordinamos por WhatsApp si tu sector no aparece.','2026-12-08 14:35:20'),
('dinein_enabled','1','2026-12-08 14:35:20'),
('dinein_note','Te esperamos. Indica tu mesa y llevamos tu pedido.','2026-12-08 14:35:20'),
('discord_url','','2026-12-08 14:35:20'),
('exchange_rate','40.0000','2026-12-08 14:36:43'),
('exchange_rate_note','Tasa referencial editable desde el panel. El monto en bol├¡vares se calcula al momento del pedido.','2026-12-08 14:35:20'),
('exchange_rate_updated_at','2026-12-08 10:37:22','2026-12-08 14:37:22'),
('facebook_url','','2026-12-08 14:37:22'),
('google_review_url','https://www.google.com/maps/place/Torogallo/@10.0863022,-69.1269092,20.56z/data=!4m8!3m7!1s0x8e875ac21f1e18bf:0x3b6f9cd9fba4ae1d!8m2!3d10.0863334!4d-69.1268465!9m1!1b1!16s/g/12hm6lrzz?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw==','2026-12-14 13:42:00'),
('instagram_url','https://www.instagram.com/torogallo_oficial/?hl=en','2026-12-08 14:35:20'),
('landmark','Frente al elevado de Yaritagua ┬À v├¡a de servicio','2026-12-08 14:35:20'),
('linkedin_url','','2026-12-08 14:35:20'),
('loyalty_enabled','1','2026-12-08 14:35:20'),
('loyalty_rate','1.00','2026-12-08 14:36:43'),
('map_lat','10.086356','2026-12-14 13:42:00'),
('map_lng','-69.126849','2026-12-14 13:42:00'),
('map_zoom','17','2026-12-14 13:42:00'),
('meta_description','TORO GALLO, tradici├│n desde 1979 en Yaritagua. Desayunos, almuerzos, parrillas, pizzas, delivery y retiro express.','2026-12-08 14:35:20'),
('payment_c2p_enabled','1','2026-12-08 14:35:20'),
('payment_cash_enabled','1','2026-12-08 14:35:20'),
('payment_instructions','Los pagos digitales quedan en revisi├│n hasta que el equipo valide la referencia. Conserva tu comprobante.','2026-12-08 14:35:20'),
('payment_pago_movil_bank','Configurar banco','2026-12-08 14:35:20'),
('payment_pago_movil_cedula','Configurar c├®dula/RIF','2026-12-08 14:35:20'),
('payment_pago_movil_enabled','1','2026-12-08 14:35:20'),
('payment_pago_movil_holder','TORO GALLO','2026-12-08 14:35:20'),
('payment_pago_movil_phone','0412-5887722','2026-12-08 14:35:20'),
('payment_pos_enabled','1','2026-12-08 14:35:20'),
('payment_zelle_email','Configurar correo Zelle','2026-12-08 14:35:20'),
('payment_zelle_enabled','1','2026-12-08 14:35:20'),
('payment_zelle_holder','TORO GALLO','2026-12-08 14:35:20'),
('pickup_enabled','1','2026-12-08 14:35:20'),
('pickup_eta_max','25','2026-12-08 14:35:20'),
('pickup_eta_min','15','2026-12-08 14:35:20'),
('pickup_note','Retiro Express en nuestra v├¡a de servicio, frente al elevado de Yaritagua.','2026-12-08 14:35:20'),
('public_email','','2026-12-08 14:35:20'),
('seed_version','1.0.0','2026-12-08 14:35:21'),
('tagline','Since 1979 ┬À Parrilla, desayunos y sabor de casa','2026-12-08 14:35:20'),
('telegram_url','','2026-12-08 14:35:20'),
('threads_url','','2026-12-08 14:35:20'),
('tiktok_url','https://www.tiktok.com/@torogallo_oficial','2026-12-08 14:35:20'),
('twitch_url','','2026-12-08 14:35:20'),
('whatsapp_display','+58 412-5887722','2026-12-08 14:35:20'),
('whatsapp_number','584125887722','2026-12-08 14:35:20'),
('whatsapp_order_footer','┬íGracias por elegir TORO GALLO desde 1979!','2026-12-08 14:35:20'),
('x_url','','2026-12-08 14:35:20'),
('youtube_url','','2026-12-08 14:35:20');
/*!40000 ALTER TABLE `settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'toro_gallo'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-14 12:11:41
