"use client";
export const dynamic = "force-dynamic";
import React, { useEffect, useState } from "react";
import {
  collection, getDocs, query, orderBy, addDoc, updateDoc,
  doc, serverTimestamp,
} from "firebase/firestore";
import { ArrowUpRight, GraduationCap, Plus, Edit2 } from "lucide-react";
import { db } from "@/lib/firebase/config";
import { COLLECTIONS } from "@/lib/firebase/firestore";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { PageLoader } from "@/components/ui/Spinner";
import { UniversityLink } from "@/components/university/UniversityLink";
import toast from "react-hot-toast";
import type { LLGLIModule } from "@/lib/types";

export default function AdminCoursesPage() {
  return (
    <AuthGuard requiredRoles={["global_admin"]}>
      <CoursesContent />
    </AuthGuard>
  );
}

/** Courses now live in Leading Lights University (own admin). Only the Leadership Incubator's weekly modules are edited here. */
function CoursesContent() {
  const [modules, setModules] = useState<LLGLIModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [moduleModal, setModuleModal] = useState(false);
  const [editModule, setEditModule] = useState<LLGLIModule | null>(null);
  const [saving, setSaving] = useState(false);

  const [moduleForm, setModuleForm] = useState({ weekNumber: 1, title: "", description: "", videoUrl: "", content: "", assignmentPrompt: "", isPublished: true });

  useEffect(() => {
    getDocs(query(collection(db, COLLECTIONS.LLGLI_MODULES), orderBy("weekNumber")))
      .then((s) => setModules(s.docs.map((d) => ({ id: d.id, ...d.data() } as LLGLIModule))))
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  // ---- LLGLI Modules ----
  const openModuleModal = (m?: LLGLIModule) => {
    setEditModule(m || null);
    setModuleForm(m
      ? { weekNumber: m.weekNumber, title: m.title, description: m.description, videoUrl: m.videoUrl || "", content: m.content || "", assignmentPrompt: m.assignmentPrompt, isPublished: m.isPublished }
      : { weekNumber: modules.length + 1, title: "", description: "", videoUrl: "", content: "", assignmentPrompt: "", isPublished: true }
    );
    setModuleModal(true);
  };

  const saveModule = async () => {
    if (!moduleForm.title || !moduleForm.assignmentPrompt) return;
    setSaving(true);
    try {
      const data = { ...moduleForm, updatedAt: serverTimestamp() };
      if (editModule) {
        await updateDoc(doc(db, COLLECTIONS.LLGLI_MODULES, editModule.id), data);
        setModules((p) => p.map((m) => m.id === editModule.id ? { ...m, ...data } as LLGLIModule : m));
        toast.success("Module updated.");
      } else {
        const ref = await addDoc(collection(db, COLLECTIONS.LLGLI_MODULES), { ...data, createdAt: serverTimestamp() });
        setModules((p) => [...p, { id: ref.id, ...data } as unknown as LLGLIModule]);
        toast.success("Module created.");
      }
      setModuleModal(false);
    } catch { toast.error("Failed."); }
    finally { setSaving(false); }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow mb-1">Admin</p>
        <h1 className="page-title">Courses</h1>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#8b2635]/10 text-[#8b2635]">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-slate-900">Courses are managed in Leading Lights University</p>
            <p className="mt-0.5 text-sm text-slate-500">
              Create, review and publish courses, approve teachers and set prices in the University admin. Published courses show here in the Global Network automatically.
            </p>
          </div>
          <UniversityLink path="/admin" className="btn-primary">
            Open University admin <ArrowUpRight className="h-3.5 w-3.5" />
          </UniversityLink>
        </div>
      </Card>

      <section id="incubator" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Global Network program</p>
            <h2 className="text-lg font-bold text-slate-900">Leadership Incubator modules</h2>
            <p className="text-sm text-slate-500">The weekly modules and assignments participants see on the Incubator page.</p>
          </div>
          <Button onClick={() => openModuleModal()}><Plus className="w-4 h-4" />Add Week</Button>
        </div>
        {modules.length === 0 && (
          <Card className="p-6 text-center text-sm text-slate-500">No modules yet. Add the first week to open the Incubator.</Card>
        )}
          {modules.map((m) => (
            <Card key={m.id} className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center text-sm font-bold text-purple-700">W{m.weekNumber}</div>
                  <div>
                    <h3 className="font-semibold text-slate-900">{m.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{m.description}</p>
                    <p className="text-xs text-indigo-600 mt-0.5 line-clamp-1">Assignment: {m.assignmentPrompt}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!m.isPublished && <Badge variant="warning">Draft</Badge>}
                  <Button variant="ghost" size="sm" onClick={() => openModuleModal(m)}><Edit2 className="w-3.5 h-3.5" /></Button>
                </div>
              </div>
            </Card>
          ))}
      </section>

      {/* Module Modal */}
      <Modal open={moduleModal} onClose={() => setModuleModal(false)} title={editModule ? "Edit Module" : "Add Week"} size="lg">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Week Number *" type="number" value={moduleForm.weekNumber} onChange={(e) => setModuleForm({ ...moduleForm, weekNumber: +e.target.value })} min={1} max={6} />
            <Input label="Title *" value={moduleForm.title} onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })} />
          </div>
          <Textarea label="Description" value={moduleForm.description} onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })} rows={2} />
          <Input label="Video URL" type="url" value={moduleForm.videoUrl} onChange={(e) => setModuleForm({ ...moduleForm, videoUrl: e.target.value })} placeholder="YouTube or Vimeo URL" />
          <Textarea label="Content / Teaching Notes" value={moduleForm.content} onChange={(e) => setModuleForm({ ...moduleForm, content: e.target.value })} rows={4} />
          <Textarea label="Assignment Prompt *" value={moduleForm.assignmentPrompt} onChange={(e) => setModuleForm({ ...moduleForm, assignmentPrompt: e.target.value })} rows={3} placeholder="What should participants reflect on and submit?" />
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={moduleForm.isPublished} onChange={(e) => setModuleForm({ ...moduleForm, isPublished: e.target.checked })} className="w-4 h-4 rounded border-slate-300 text-indigo-600" />
            Published
          </label>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setModuleModal(false)}>Cancel</Button>
            <Button className="flex-1" onClick={saveModule} loading={saving}>{editModule ? "Update" : "Create"} Week</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
