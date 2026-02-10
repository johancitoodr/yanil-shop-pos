import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Download } from "lucide-react";

interface Invoice {
  id: string;
  invoice_number: number;
  created_at: string;
  sales: {
    id: string;
    subtotal: number;
    itbis_rate: number;
    itbis_amount: number;
    total: number;
    payment_method: string;
    customers: { name: string; phone: string; address: string } | null;
  } | null;
}

interface SaleItem {
  quantity: number;
  unit_price: number;
  subtotal: number;
  products: { name: string } | null;
}

export default function Invoices() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [items, setItems] = useState<SaleItem[]>([]);
  const invoiceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("invoices")
        .select("*, sales(id, subtotal, itbis_rate, itbis_amount, total, payment_method, customers(name, phone, address))")
        .order("invoice_number", { ascending: false });
      setInvoices((data as Invoice[]) || []);
    };
    fetch();
  }, []);

  const viewInvoice = async (inv: Invoice) => {
    setSelected(inv);
    if (inv.sales) {
      const { data } = await supabase
        .from("sale_items")
        .select("quantity, unit_price, subtotal, products(name)")
        .eq("sale_id", inv.sales.id);
      setItems((data as SaleItem[]) || []);
    }
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  const handlePrint = () => {
    if (!invoiceRef.current) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html><head><title>Factura #${selected?.invoice_number}</title>
      <style>body{font-family:Arial,sans-serif;padding:20px;color:#333}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f8f8f8}.header{text-align:center;margin-bottom:20px}.total{font-weight:bold;font-size:18px}</style>
      </head><body>${invoiceRef.current.innerHTML}</body></html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Facturas</h1>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No. Factura</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Pago</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">#{inv.invoice_number}</TableCell>
                  <TableCell>{new Date(inv.created_at).toLocaleDateString("es-DO")}</TableCell>
                  <TableCell>{(inv.sales?.customers as any)?.name || "—"}</TableCell>
                  <TableCell className="text-right">{formatCurrency(inv.sales?.total || 0)}</TableCell>
                  <TableCell className="capitalize">
                    {inv.sales?.payment_method === "cash" ? "Efectivo" : inv.sales?.payment_method === "card" ? "Tarjeta" : inv.sales?.payment_method === "transfer" ? "Transferencia" : inv.sales?.payment_method === "credit" ? "Crédito" : inv.sales?.payment_method}
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost" onClick={() => viewInvoice(inv)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {invoices.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No hay facturas</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!selected} onOpenChange={() => setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>Factura #{selected?.invoice_number}</span>
              <Button size="sm" variant="outline" onClick={handlePrint}>
                <Download className="mr-2 h-4 w-4" /> Descargar PDF
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div ref={invoiceRef}>
            <div className="header text-center mb-6">
              <h2 className="text-xl font-bold text-primary">Yanil Shop</h2>
              <p className="text-sm text-muted-foreground">Calle Doctor Tejada Florentino 11, Tenares</p>
              <p className="text-sm text-muted-foreground">RNC: 133366096 | Tel: +1 (809) 454-2641</p>
              <p className="text-sm font-medium mt-2">Factura #{selected?.invoice_number}</p>
              <p className="text-xs text-muted-foreground">{selected && new Date(selected.created_at).toLocaleDateString("es-DO", { year: "numeric", month: "long", day: "numeric" })}</p>
            </div>

            {selected?.sales?.customers && (
              <div className="mb-4 text-sm">
                <p><strong>Cliente:</strong> {(selected.sales.customers as any).name}</p>
                {(selected.sales.customers as any).phone && <p><strong>Tel:</strong> {(selected.sales.customers as any).phone}</p>}
                {(selected.sales.customers as any).address && <p><strong>Dir:</strong> {(selected.sales.customers as any).address}</p>}
              </div>
            )}

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Producto</TableHead>
                  <TableHead className="text-right">Cant.</TableHead>
                  <TableHead className="text-right">Precio</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, i) => (
                  <TableRow key={i}>
                    <TableCell>{(item.products as any)?.name}</TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">{formatCurrency(item.unit_price)}</TableCell>
                    <TableCell className="text-right">{formatCurrency(item.subtotal)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="mt-4 text-right space-y-1">
              <p className="text-sm">Subtotal: {formatCurrency(selected?.sales?.subtotal || 0)}</p>
              {(selected?.sales?.itbis_rate || 0) > 0 && (
                <p className="text-sm">ITBIS ({selected?.sales?.itbis_rate}%): {formatCurrency(selected?.sales?.itbis_amount || 0)}</p>
              )}
              <p className="text-lg font-bold">Total: {formatCurrency(selected?.sales?.total || 0)}</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
