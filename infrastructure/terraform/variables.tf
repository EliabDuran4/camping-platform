variable "resource_group_name" {
  description = "Nombre del Resource Group"
  type        = string
  default     = "camping-platform-rg"
}

variable "location" {
  description = "Región de Azure"
  type        = string
  default     = "East US"
}

variable "app_name" {
  description = "Nombre base de la aplicación"
  type        = string
  default     = "campingmx"
}

variable "sql_admin_login" {
  description = "Usuario administrador de SQL Server"
  type        = string
  default     = "sqladmin"
}

variable "sql_admin_password" {
  description = "Contraseña de SQL Server"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "JWT Secret"
  type        = string
  sensitive   = true
  default     = "camping_secret_key_2025"
}

variable "stripe_secret_key" {
  description = "Stripe Secret Key"
  type        = string
  sensitive   = true
}

variable "stripe_public_key" {
  description = "Stripe Public Key"
  type        = string
}

variable "mp_access_token" {
  description = "MercadoPago Access Token"
  type        = string
  sensitive   = true
}

variable "mp_public_key" {
  description = "MercadoPago Public Key"
  type        = string
}