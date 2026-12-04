# Concurrencia, traslados y reservas de inventario

## Modelo
`inventory_balances.quantity` = existencia física; `reserved_qty` = reservado. Disponible = `quantity - reserved_qty`.

## Operaciones
- **Salida/ajuste:** se rechaza si deja menos que lo reservado (`INSUFFICIENT_AVAILABLE_STOCK` cuando hay reservas; `INSUFFICIENT_STOCK` en el caso clásico).
- **Traslado:** `POST /api/v1/movements/transfer`. Rechaza origen = destino (`400`), bloquea saldos en orden ascendente de ubicación para evitar interbloqueos, crea `inventory_transfers` (`TRF-AAAA-NNNNNN`) y dos movimientos `TRANSFER_OUT`/`TRANSFER_IN` enlazados por `transfer_id`. Listado: `GET /api/v1/movements/transfers`.
- **Reservas:** `GET/POST /api/v1/balances/reservations`, `POST .../:id/release`, `POST .../:id/consume`.
- **Secuencias:** `business_sequences` genera códigos por empresa y año con bloqueo de fila.
- **Saldo inicial sin carrera:** `getOrCreateLockedBalance` reintenta ante violación única.
- **Recepción de órdenes:** `receiveReplenishmentOrder` bloquea la orden; una segunda recepción concurrente recibe `409`.

Transacciones envueltas en `backend/src/utils/withTransactionRetry.js` (serializa en SQLite y reintenta `ER_LOCK_DEADLOCK` en MySQL).

Prueba: `security_p1_inventory_iot_concurrency.integration.test.js` (dos traslados concurrentes de 6 sobre 10 disponibles: uno `201`, otro `409`).
