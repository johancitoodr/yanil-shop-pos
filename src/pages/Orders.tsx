import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CalendarClock, CalendarCheck, AlertTriangle, XCircle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface Order {
  id: string;
  customer_id: string | null;
  customer_name: string | null;
  sale_type: string;
  delivery_date: string | null;
  payment_method: string;
  total: number;
  status: string;
  created_at: string;
  customers?: { name: string } | null;
}

export default function Orders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
  const [completeOrder, setCompleteOrder] = useState<Order | null>(null);
  const { toast } = useToast();

  const fetchOrders = async () => {
    const { data } = await supabase
      .from("sales")
      .select("*, customers(name)")
      .eq("sale_type", "order")
      .order("delivery_date", { ascending: true });
    setOrders((data as Order[]) || []);
  };

  useEffect(() => { fetchOrders(); }, []);

  const handleCancel = async (order: Order) => {
    // Restore stock
    const { data: saleItems } = await supabase
      .from("sale_items")
      .select("product_id, quantity")
      .eq("sale_id", order.id);

    if (saleItems) {
      for (const item of saleItems) {
        const { data: product } = await supabase
          .from("products")
          .select("stock_quantity")
          .eq("id", item.product_id)
          .single();
        if (product) {
          await supabase.from("products").update({ stock_quantity: product.stock_quantity + item.quantity }).eq("id", item.product_id);
          await supabase.from("inventory_movements").insert({
            product_id: item.product_id, movement_type: "in", quantity: item.quantity,
            reason: "Cancelación de pedido", reference_id: order.id,
          });
        }
      }
    }

    await supabase.from("sales").update({ status: "cancelled" }).eq("id", order.id);
    toast({ title: "Pedido cancelado y stock devuelto" });
    fetchOrders();
  };

  const handleComplete = async (orderId: string) => {
    await supabase.from("sales").update({ status: "completed" }).eq("id", orderId);
    toast({ title: "Pedido completado" });
    fetchOrders();
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(dayAfter.getDate() + 1);

  const formatDate = (d: Date) => d.toISOString().split("T")[0];

  const todayOrders = orders.filter((o) => o.delivery_date === formatDate(today) && o.status !== "completed");
  const tomorrowOrders = orders.filter((o) => o.delivery_date === formatDate(tomorrow) && o.status !== "completed");
  const overdueOrders = orders.filter((o) => o.delivery_date && o.delivery_date < formatDate(today) && o.status !== "completed");
  const allPending = orders.filter((o) => o.status !== "completed");

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  const getCustomerName = (o: Order) =>
    (o.customers as any)?.name || o.customer_name || "—";

  const renderTable = (items: Order[]) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Fecha Entrega</TableHead>
          <TableHead>Cliente</TableHead>
          <TableHead>Pago</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
              No hay pedidos en esta categoría
            </TableCell>
          </TableRow>
        ) : (
          items.map((o) => (
            <TableRow key={o.id}>
              <TableCell>{o.delivery_date ? new Date(o.delivery_date + "T00:00:00").toLocaleDateString("es-DO") : "—"}</TableCell>
              <TableCell>{getCustomerName(o)}</TableCell>
              <TableCell className="capitalize">
                {o.payment_method === "cash" ? "Efectivo" : o.payment_method === "card" ? "Tarjeta" : o.payment_method === "transfer" ? "Transferencia" : o.payment_method === "credit" ? "Crédito" : o.payment_method}
              </TableCell>
              <TableCell className="text-right font-medium">{formatCurrency(o.total)}</TableCell>
              <TableCell>
                <Badge variant={o.status === "completed" ? "default" : o.status === "pending" ? "secondary" : "destructive"}>
                  {o.status === "completed" ? "Completado" : o.status === "pending" ? "Pendiente" : "Cancelado"}
                </Badge>
              </TableCell>
              <TableCell>
                {o.status === "pending" && (
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" title="Completar" onClick={() => setCompleteOrder(o)}>
                      <CheckCircle className="h-4 w-4 text-primary" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" title="Cancelar" onClick={() => setCancelOrder(o)}>
                      <XCircle className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                )}
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Pedidos / Entregas</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Hoy</CardTitle>
            <CalendarCheck className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{todayOrders.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Mañana</CardTitle>
            <CalendarClock className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{tomorrowOrders.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Retrasados</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-destructive">{overdueOrders.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="today">
        <TabsList>
          <TabsTrigger value="today">Hoy ({todayOrders.length})</TabsTrigger>
          <TabsTrigger value="tomorrow">Mañana ({tomorrowOrders.length})</TabsTrigger>
          <TabsTrigger value="overdue">Retrasados ({overdueOrders.length})</TabsTrigger>
          <TabsTrigger value="all">Todos ({allPending.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="today"><Card><CardContent className="p-0">{renderTable(todayOrders)}</CardContent></Card></TabsContent>
        <TabsContent value="tomorrow"><Card><CardContent className="p-0">{renderTable(tomorrowOrders)}</CardContent></Card></TabsContent>
        <TabsContent value="overdue"><Card><CardContent className="p-0">{renderTable(overdueOrders)}</CardContent></Card></TabsContent>
        <TabsContent value="all"><Card><CardContent className="p-0">{renderTable(allPending)}</CardContent></Card></TabsContent>
      </Tabs>

      <AlertDialog open={!!cancelOrder} onOpenChange={(open) => !open && setCancelOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cancelar este pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción cancelará el pedido de {cancelOrder ? getCustomerName(cancelOrder) : ""} por {cancelOrder ? formatCurrency(cancelOrder.total) : ""} y devolverá el stock al inventario. No se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, mantener</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (cancelOrder) handleCancel(cancelOrder); setCancelOrder(null); }}>
              Sí, cancelar pedido
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!completeOrder} onOpenChange={(open) => !open && setCompleteOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Completar este pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Se marcará como completado el pedido de {completeOrder ? getCustomerName(completeOrder) : ""} por {completeOrder ? formatCurrency(completeOrder.total) : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (completeOrder) handleComplete(completeOrder.id); setCompleteOrder(null); }}>
              Sí, completar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
