output "sql_server_name" {
  value = azurerm_mssql_server.main.fully_qualified_domain_name
}

output "user_service_url" {
  value = "https://${azurerm_linux_web_app.user_service.default_hostname}"
}

output "camping_service_url" {
  value = "https://${azurerm_linux_web_app.camping_service.default_hostname}"
}

output "booking_service_url" {
  value = "https://${azurerm_linux_web_app.booking_service.default_hostname}"
}

output "payment_service_url" {
  value = "https://${azurerm_linux_web_app.payment_service.default_hostname}"
}

output "notification_service_url" {
  value = "https://${azurerm_linux_web_app.notification_service.default_hostname}"
}

output "geojson_service_url" {
  value = "https://${azurerm_linux_web_app.geojson_service.default_hostname}"
}

output "dashboard_service_url" {
  value = "https://${azurerm_linux_web_app.dashboard_service.default_hostname}"
}

output "frontend_url" {
  value = "https://${azurerm_static_site.frontend.default_host_name}"
}