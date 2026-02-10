import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Supplier { id: string; name: string; }
interface AP {
  id: string;
  supplier_id: string;
  description: string;
  original_amount: number;
  paid_amount: number;
  balance: number;
  status: string;
  created_at: string;
  suppliers: { name: string } | null;
}

export default function AccountsPayable() {
  const { toast } = useToast();
  const [accounts, setAccounts] = useState<AP[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [open, setOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [form, setForm] = useState({ supplier_id: "", description: "", original_amount: "" });

  const fetchData = async () => {
    const [apRes, supRes] = await Promise.all([
      supabase.from("accounts_payable").select("*, suppliers(name)").order("created_at", { ascending: false }),
      supabase.from("suppliers").select("id, name").order("name"),
    ]);
    setAccounts((apRes.data as AP[]) || []);
    setSuppliers((supRes.data as Supplier[]) || []);
  };

  useEffect(() => { fetchData(); }, []);

  const handleCreate = async () => {
    const amount = Number(form.original_amount);
    const { error } = await supabase.from("accounts_payable").insert({
      supplier_id: form.supplier_id,
      description: form.description,
      original_amount: amount,
      balance: amount,
    });
    if (error) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    } else {
      toast({ title: "Cuenta creada" });
      setOpen(false);
      setForm({ supplier_id: "", description: "", original_amount: "" });
      fetchData();
    }
  };

  const handlePayment = async () => {
    const account = accounts.find((a) => a.id === selectedId);
    if (!account) return;
    const amount = Number(payAmount);
    if (amount <= 0 || amount > account.balance) {
      toast({ variant: "destructive", title: "Monto inválido" });
      return;
    }

    await supabase.from("supplier_payments").insert({
      account_id: selectedId,
      amount,
      payment_method: payMethod,
    });

    const newPaid = account.paid_amount + amount;
    const newBalance = account.original_amount - newPaid;
    const newStatus = newBalance <= 0 ? "paid" : "partial";

    await supabase.from("accounts_payable").update({
      paid_amount: newPaid,
      balance: newBalance,
      status: newStatus,
    }).eq("id", selectedId);

    toast({ title: "Abono registrado" });
    setPayOpen(false);
    setPayAmount("");
    fetchData();
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat("es-DO", { style: "currency", currency: "DOP" }).format(val);

  const statusLabel = (s: string) => s === "paid" ? "Pagado" : s === "partial" ? "Parcial" : "Pendiente";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Cuentas por Pagar</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="mr-2 h-4 w-4" /> Nueva Cuenta</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nueva Cuenta por Pagar</DialogTitle></DialogHeader>
            <div className="grid gap-3">
              <div>
                <Label>Proveedor</Label>
                <Select value={form.supplier_id} onValueChange={(v) => setForm({ ...form, supplier_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Descripción</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
              <div><Label>Monto</Label><Input type="number" value={form.original_amount} onChange={(e) => setForm({ ...form, original_amount: e.target.value })} /></div>
              <Button onClick={handleCreate}>Guardar</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Proveedor</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead className="text-right">Monto</TableHead>
                <TableHead className="text-right">Pagado</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{(a.suppliers as any)?.name || "—"}</TableCell>
                  <TableCell>{a.description || "—"}</TableCell>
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
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No hay cuentas por pagar</TableCell></TableRow>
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
              <Label>Método</Label>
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
