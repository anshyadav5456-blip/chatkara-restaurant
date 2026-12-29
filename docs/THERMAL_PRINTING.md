# Thermal Kitchen Printing (58mm / 80mm)

Chatkara includes ready-to-print thermal layouts (`KitchenTicketView`, `CustomerReceiptView`) and `@media print` CSS isolating 78mm-wide monochrome ticket receipts with print audit logging (`print_logs`).

## Immediate Browser Printing
- Click **Print KOT** on any KDS card or Orders Hub row, or **Receipt** in Cashier POS.
- Select your USB/Wi-Fi thermal printer in the system print dialog and disable headers/footers.

## Automatic Silent Printing (Production Kitchens)
Browsers block silent printing by default for security. To print KOT tickets automatically without clicking the print dialog:
1. **QZ Tray (Recommended for LAN/USB):** Install QZ Tray on the kitchen workstation and subscribe to `/api/sse` to send raw ESC/POS bytes to the kitchen printer.
2. **PrintNode Cloud Agent:** Forward `order.created` events server-side to PrintNode's HTTPS API targeting your thermal printer ID.
3. **Chrome Kiosk Mode:** Launch the dedicated KDS tablet/PC with `--kiosk-printing` and set the 80mm printer as the OS default.
