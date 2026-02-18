import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";

interface Customer {
  id: string;
  name: string;
}

interface Sale {
  id: string;
  customer_id: string | null;
  customer_name: string | null;
  sale_type: string;
  payment_method: string;
  subtotal: number;
  itbis_amount: number;
  total: number;
  status: string;
  created_at: string;
  delivery_date: string | null;
  notes: string | null;
  customers?: { name: string } | null;
}

interface EditSaleDialogProps {
  sale: Sale | null;
  customers: Customer[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export default function EditSaleDialog({ sale, customers, open, onOpenChange, onSaved }: EditSaleDialogProps) {
  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const resetForm = (s: Sale) => {
    setStatus(s.status);
    setPaymentMethod(s.payment_method);
    setCustomerId(s.customer_id || "general");
    setCustomerName(s.customer_name || "");
    setDeliveryDate(s.delivery_date || "");
    setNotes(s.notes || "");
  };

  // Reset form when sale changes
  if (sale && open && status === "") {
    resetForm(sale);
  }

  const handleOpenChange = (o: boolean) => {
    if (!o) {
      setStatus("");
      setPaymentMethod("");
      setCustomerId("");
      setCustomerName("");
      setDeliveryDate("");
      setNotes("");
    }
    onOpenChange(o);
  };

  const handleSave = async () => {
    if (!sale) return;
    setSaving(true);

    const isCancelling = status === "cancelled" && sale.status !== "cancelled";

    // If cancelling, restore stock first
    if (isCancelling) {
      const { data: saleItems } = await supabase
        .from("sale_items")
        .select("product_id, quantity")
        .eq("sale_id", sale.id);

      if (saleItems && saleItems.length > 0) {
        for (const item of saleItems) {
          // Get current stock
          const { data: product } = await supabase
            .from("products")
            .select("stock_quantity")
            .eq("id", item.product_id)
            .single();

          if (product) {
            await supabase
              .from("products")
              .update({ stock_quantity: product.stock_quantity + item.quantity })
              .eq("id", item.product_id);

            await supabase.from("inventory_movements").insert({
              product_id: item.product_id,
              movement_type: "in",
              quantity: item.quantity,
              reason: "Cancelación de venta",
              reference_id: sale.id,
            });
          }
        }
      }
    }

    const updateData: Record<string, unknown> = {
      status,
      payment_method: paymentMethod,
      customer_id: customerId && customerId !== "general" ? customerId : null,
      customer_name: customerName || (customerId === "general" || !customerId ? "General" : null),
      notes: notes || null,
    };

    if (sale.sale_type === "order") {
      updateData.delivery_date = deliveryDate || null;
    }

    const { error } = await supabase
      .from("sales")
      .update(updateData)
      .eq("id", sale.id);

    setSaving(false);

    if (error) {
      toast({ variant: "destructive", title: "Error al actualizar", description: error.message });
      return;
    }

    toast({ title: isCancelling ? "Venta cancelada y stock devuelto" : "Venta actualizada" });
    handleOpenChange(false);
    onSaved();
  };

  if (!sale) return null;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Editar Venta</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Total: {formatCurrency(sale.total)}</span>
            <span>{new Date(sale.created_at).toLocaleDateString("es-DO")}</span>
          </div>

          <div>
            <Label className="text-xs">Estado</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="completed">Completada</SelectItem>
                <SelectItem value="pending">Pendiente</SelectItem>
                <SelectItem value="cancelled">Cancelada</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs">Método de Pago</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Efectivo</SelectItem>
                <SelectItem value="card">Tarjeta</SelectItem>
                <SelectItem value="transfer">Transferencia</SelectItem>
                <SelectItem value="credit">Crédito</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-xs">Cliente</Label>
            <Select value={customerId} onValueChange={setCustomerId}>
              <SelectTrigger className="h-8"><SelectValue placeholder="General" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="general">General</SelectItem>
                {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              placeholder="Nombre del cliente"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="h-8 mt-1"
            />
          </div>

          {sale.sale_type === "order" && (
            <div>
              <Label className="text-xs">Fecha de Entrega</Label>
              <Input type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} className="h-8" />
            </div>
          )}

          <div>
            <Label className="text-xs">Notas</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>

          <Button className="w-full" onClick={handleSave} disabled={saving}>
            {saving ? "Guardando..." : "Guardar Cambios"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
