import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface AR {
  id: string;
  original_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  created_at: string;
  customers: { name: string } | null;
}

export default function AccountsReceivable() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<AR[]>([]);
  const [payOpen, setPayOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");

  const fetchAccounts = async () => {
    const { data } = await supabase
      .from("accounts_receivable")
      .select("*, customers(name)")
      .order("created_at", { ascending: false });
    setAccounts((data as AR[]) || []);
  };

  useEffect(() => { fetchAccounts(); }, []);

  const handlePayment = async () => {
    const account = accounts.find((a) => a.id === selectedId);
    if (!account) return;
    const amount = Number(payAmount);
    if (amount <= 0 || amount > account.balance) {
      toast({ variant: "destructive", title: "Monto inválido" });
      return;
    }

    await supabase.from("customer_payments").insert({
      account_id: selectedId,
      amount,
      payment_method: payMethod,
    });

    const newPaid = account.paid_amount + amount;
    const newBalance = account.original_amount - newPaid;
    const newStatus = newBalance <= 0 ? "paid" : "partial";

    await supabase.from("accounts_receivable").update({
      paid_amount: newPaid,
      balance: newBalance,
      status: newStatus,
    }).eq("id", selectedId);

    toast({ title: "Abono registrado" });
    setPayOpen(false);
    setPayAmount("");
    fetchAccounts();
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  const statusLabel = (s: string) => s === "paid" ? "Saldado" : s === "partial" ? "Parcial" : "Pendiente";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Cuentas por Cobrar</h1>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead className="text-right">Monto Original</TableHead>
                <TableHead className="text-right">Pagado</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{(a.customers as any)?.name || "—"}</TableCell>
                  <TableCell className="text-right">{formatCurrency(a.original_amount)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(a.paid_amount)}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(a.balance)}</TableCell>
                  <TableCell>
                    <Badge variant={a.status === "paid" ? "default" : a.status === "partial" ? "secondary" : "destructive"}>
                      {statusLabel(a.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {a.status !== "paid" && (
                      <Button size="sm" variant="outline" onClick={() => { setSelectedId(a.id); setPayOpen(true); }}>
                        <DollarSign className="mr-1 h-3 w-3" /> Abonar
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {accounts.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No hay cuentas por cobrar</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar Abono</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div><Label>Monto</Label><Input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></div>
            <div>
              <Label>Método de Pago</Label>
              <Select value={payMethod} onValueChange={setPayMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Efectivo</SelectItem>
                  <SelectItem value="card">Tarjeta</SelectItem>
                  <SelectItem value="transfer">Transferencia</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handlePayment}>Registrar Abono</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
