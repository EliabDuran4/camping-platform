terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.0"
    }
  }
}

provider "azurerm" {
  features {}
}

# ── Resource Group ───────────────────────────────────────
resource "azurerm_resource_group" "main" {
  name     = var.resource_group_name
  location = var.location
}

# ── SQL Server ───────────────────────────────────────────
resource "azurerm_mssql_server" "main" {
  name                         = "${var.app_name}-sqlserver"
  resource_group_name          = azurerm_resource_group.main.name
  location                     = azurerm_resource_group.main.location
  version                      = "12.0"
  administrator_login          = var.sql_admin_login
  administrator_login_password = var.sql_admin_password

  tags = { environment = "production" }
}

# ── SQL Database ─────────────────────────────────────────
resource "azurerm_mssql_database" "main" {
  name      = "CampingDB"
  server_id = azurerm_mssql_server.main.id
  sku_name  = "S0"

  tags = { environment = "production" }
}

# ── Firewall Rule — permitir servicios Azure ─────────────
resource "azurerm_mssql_firewall_rule" "allow_azure" {
  name             = "AllowAzureServices"
  server_id        = azurerm_mssql_server.main.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}

# ── App Service Plan ─────────────────────────────────────
resource "azurerm_service_plan" "main" {
  name                = "${var.app_name}-plan"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = "B1"
}

# ── Variables de entorno compartidas ────────────────────
locals {
  db_connection_string = "Server=${azurerm_mssql_server.main.fully_qualified_domain_name};Database=CampingDB;User=${var.sql_admin_login};Password=${var.sql_admin_password};"

  common_env = {
    DB_SERVER          = azurerm_mssql_server.main.fully_qualified_domain_name
    DB_NAME            = "CampingDB"
    DB_USER            = var.sql_admin_login
    DB_PASSWORD        = var.sql_admin_password
    DB_WINDOWS_AUTH    = "false"
    JWT_SECRET         = var.jwt_secret
    NODE_ENV           = "production"
  }
}

# ── user-service ─────────────────────────────────────────
resource "azurerm_linux_web_app" "user_service" {
  name                = "${var.app_name}-user-service"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT            = "8080"
    JWT_EXPIRES_IN  = "24h"
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── camping-service ──────────────────────────────────────
resource "azurerm_linux_web_app" "camping_service" {
  name                = "${var.app_name}-camping-service"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT = "8080"
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── booking-service ──────────────────────────────────────
resource "azurerm_linux_web_app" "booking_service" {
  name                = "${var.app_name}-booking-service"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT = "8080"
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── payment-service ──────────────────────────────────────
resource "azurerm_linux_web_app" "payment_service" {
  name                = "${var.app_name}-payment-service"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT              = "8080"
    STRIPE_SECRET_KEY = var.stripe_secret_key
    STRIPE_PUBLIC_KEY = var.stripe_public_key
    MP_ACCESS_TOKEN   = var.mp_access_token
    MP_PUBLIC_KEY     = var.mp_public_key
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── notification-service ─────────────────────────────────
resource "azurerm_linux_web_app" "notification_service" {
  name                = "${var.app_name}-notification-svc"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT = "8080"
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── geojson-service ──────────────────────────────────────
resource "azurerm_linux_web_app" "geojson_service" {
  name                = "${var.app_name}-geojson-service"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT = "8080"
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── dashboard-service ────────────────────────────────────
resource "azurerm_linux_web_app" "dashboard_service" {
  name                = "${var.app_name}-dashboard-service"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {
    application_stack {
      node_version = "18-lts"
    }
    always_on = false
  }

  app_settings = merge(local.common_env, {
    PORT = "8080"
    WEBSITE_RUN_FROM_PACKAGE = "1"
  })
}

# ── Static Web App (Frontend) ────────────────────────────
resource "azurerm_static_site" "frontend" {
  name                = "${var.app_name}-frontend"
  resource_group_name = azurerm_resource_group.main.name
  location            = "mexicocentral"
  sku_tier            = "Free"
  sku_size            = "Free"
}