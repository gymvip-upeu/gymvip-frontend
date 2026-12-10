import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
// ==============================================================================
// GYM VIP — Pantalla: ClasesEntrenamientoPage (Entrenamiento y Clases EMP-04/05)
// ==============================================================================

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from '@mui/material';


import BenefitAgendaWorkspace from '../loyalty/BenefitAgendaWorkspace.jsx';
import ExerciseManagementPanel from './ExerciseManagementPanel.jsx';
import TrainingSpacesPanel from './TrainingSpacesPanel.jsx';
import ClassReservationsPanel from './ClassReservationsPanel.jsx';
import { Icon } from '../../components/common/Icons.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { hasPermission, isSuperAdminAccount } from '../../../domain/policy/permissionsService.js';

import { Alert } from '../../components/common/Alert.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { Button } from '../../components/common/Button.jsx';

export default function ClasesEntrenamientoPage({ initialClassId, scope }) {
  const { listTrainingRoutinesApi, listTrainingExercisesApi, listClassTrainersApi, createTrainingClassApi, createTrainingRoutineApi } = useApplicationServices().enterpriseOps;
  const reservations = useApplicationServices().classReservations;
  const { getBranchesApi } = useApplicationServices().staff;

  const { token, user } = useAuth();
  const organizationId = scope?.organizationId || (isSuperAdminAccount(user) ? '' : user?.organizationId) || '';
  const canManageClasses = hasPermission(user, 'training.classes.manage');
  const canCreateRoutine = hasPermission(user, 'training.routines.create');
  const canReadRoster = hasPermission(user, 'training.classes.roster');
  const canReadRoutines = hasPermission(user, 'training.routines.read');
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState('');
  const [trainers, setTrainers] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [classesRefresh, setClassesRefresh] = useState(0);
  const [routines, setRoutines] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [classProposal, setClassProposal] = useState(null);
  const [publishingClass, setPublishingClass] = useState(false);
  const [classResultUnknown, setClassResultUnknown] = useState(false);
  const publishingGuard = useRef(false);
  const [classForm, setClassForm] = useState({ title: '', category: 'FUNCIONAL', trainerAccountId: '', spaceId: '', startsAt: `${new Date().toLocaleDateString("sv-SE", { timeZone: "America/Lima" })}T18:00`, durationMinutes: 60, capacity: 20 });
  const [routineForm, setRoutineForm] = useState({ title: '', goal: 'Hipertrofia', level: 'INTERMEDIO', durationMinutes: 50, exerciseId: '', notes: '' });
  const context = `${token}:${organizationId}:${scope?.branchId || ''}:${branchId}`;
  const currentContext = useRef(context);
  currentContext.current = context;

  const loadAll = useCallback(async () => {
    const requestContext = currentContext.current;
    setError('');
      const [rts, exs] = await Promise.allSettled([
        canReadRoutines ? listTrainingRoutinesApi(token) : [],
        canCreateRoutine ? listTrainingExercisesApi(token) : [],
      ]);
      if (requestContext !== currentContext.current) return false;
      if (rts.status === 'fulfilled') setRoutines(Array.isArray(rts.value) ? rts.value : []);
      if (exs.status === 'fulfilled') setExercises(Array.isArray(exs.value) ? exs.value : []);
      setClassesRefresh(value => value + 1);
      const complete = rts.status === 'fulfilled' && exs.status === 'fulfilled';
      if (!complete) setError('No pudimos actualizar una parte del entrenamiento. Las reservas se consultan por separado.');
      return complete;
  }, [token, organizationId, branchId, canReadRoutines, canCreateRoutine, listTrainingRoutinesApi, listTrainingExercisesApi]);

  useEffect(() => {
    let active = true;
    setBranches([]); setBranchId(''); setSpaces([]); setTrainers([]); setRoutines([]); setExercises([]);
    setClassProposal(null); setClassResultUnknown(false); setNotice('');
    getBranchesApi(token, scope).then((result) => {
      if (!active) return;
      const available = result.filter((branch) => branch.status === 'ACTIVO' && (!scope?.branchId || String(branch.id) === String(scope.branchId)));
      setBranches(available);
      setBranchId(available[0]?.id ?? '');
    }).catch(() => { if (active) setError('No se pudieron consultar las sedes.'); });
    return () => { active = false; };
  }, [token, scope?.organizationId, scope?.branchId]);

  useEffect(() => {
    if (!canManageClasses || !branchId) return;
    let active = true;
    listClassTrainersApi(branchId, token).then((result) => {
      if (active) setTrainers(result);
    }).catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [branchId, canManageClasses, token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateClass = async (e) => {
    e.preventDefault();
    if (publishingGuard.current || classResultUnknown) return;
    setError('');
    try {
      const capacity = Number(classForm.capacity), duration = Number(classForm.durationMinutes);
      if (!Number.isInteger(capacity) || capacity < 1 || capacity > 1000 || !Number.isInteger(duration) || duration < 15 || duration > 480) {
        throw new Error('Indica cupos enteros entre 1 y 1000 y una duración entre 15 y 480 minutos.');
      }
      const selectedSpace = spaces.find(space => space.id === classForm.spaceId);
      if (classForm.spaceId && (!selectedSpace || capacity > selectedSpace.capacity)) throw new Error('Selecciona un espacio activo y ajusta el cupo a su aforo.');
      setClassProposal({
        ...classForm,
        spaceId: classForm.spaceId || null,
        branchId,
        trainerAccountId: classForm.trainerAccountId || null,
        startsAt: classForm.startsAt.length === 16 ? `${classForm.startsAt}:00` : classForm.startsAt,
        durationMinutes: duration,
        capacity,
      });
    } catch (err) {
      setError(err.message);
    }
  };

  async function publishClass() {
    if (!classProposal || publishingGuard.current || classResultUnknown) return;
    publishingGuard.current = true; setPublishingClass(true); setError('');
    const requestContext = currentContext.current;
    try {
      const result = await createTrainingClassApi(classProposal, token);
      if (requestContext !== currentContext.current) return;
      if (!result?.id || result.status !== 'PROGRAMADA') throw new Error('No pudimos confirmar la publicación. Consulta el listado antes de repetirla.');
      setNotice(`Clase grupal «${classProposal.title}» publicada para reservas en app móvil.`);
      setClassForm(current => ({ ...current, title: '' })); setClassProposal(null);
      setClassesRefresh(value => value + 1);
      await loadAll();
    } catch (failure) {
      if (requestContext === currentContext.current) { setError(failure.message); setClassProposal(null); setClassResultUnknown(true); }
    } finally { publishingGuard.current = false; setPublishingClass(false); }
  }

  const handleCreateRoutine = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createTrainingRoutineApi({
        title: routineForm.title,
        goal: routineForm.goal,
        level: routineForm.level,
        durationMinutes: Math.max(10, Number(routineForm.durationMinutes)),
        personal: false,
        notes: routineForm.notes,
        items: routineForm.exerciseId ? [{ exerciseId: routineForm.exerciseId, setsCount: 4, repsTarget: '10-12', restSeconds: 90 }] : [],
      }, token);
      setNotice(`Rutina «${routineForm.title}» registrada y visible en el portal del socio.`);
      setRoutineForm({ ...routineForm, title: '', notes: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section style={{ maxWidth: '1240px', margin: '0 auto', display: 'grid', gap: '18px' }}>
      <p style={{ margin: 0, fontSize: '14px', color: 'var(--color-text-secondary)' }}>
        Programación de clases grupales con control de cupos concurrentes y biblioteca de rutinas para entrenadores y socios.
      </p>

      {error && <Alert variant="danger" message={error} onClose={() => setError('')} />}
      {notice && <Alert variant="success" message={notice} onClose={() => setNotice('')} />}

      {!scope?.branchId && branches.length > 0 && (
        <TextField select size="small" label="Sede de trabajo" value={branchId} disabled={publishingClass}
          onChange={(event) => {
            setTrainers([]);
            setSpaces([]);
            setClassProposal(null); setClassResultUnknown(false);
            setClassForm((current) => ({ ...current, trainerAccountId: '', spaceId: '' }));
            setBranchId(event.target.value);
          }}>
          {branches.map((branch) => <MenuItem key={branch.id} value={branch.id}>{branch.name}</MenuItem>)}
        </TextField>
      )}
      <ExerciseManagementPanel key={branchId} user={user} token={token} branchId={branchId} onPublished={loadAll} />
      {canManageClasses && <TrainingSpacesPanel key={`spaces:${token}:${organizationId}:${branchId}`} organizationId={organizationId}
        branchId={branchId} token={token} canManage={hasPermission(user, 'branches.manage')} onSpaces={setSpaces} />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: '24px' }}>
        {canManageClasses && (
          <form className="card" onSubmit={handleCreateClass} style={{ padding: '18px', display: 'grid', gap: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '15px', color: 'var(--color-gold)' }}>Nueva Clase Grupal</h2>
            {classResultUnknown && <Stack sx={{ gap: 1.5 }}><Alert variant="warning" message="Consulta las clases antes de repetir la publicación para evitar duplicados." />
              <Button type="button" variant="secondary" onClick={async () => {
                try { await reservations.list({ organizationId, branchId }, token); setClassesRefresh(value => value + 1); setClassResultUnknown(false); }
                catch (failure) { setError(failure.message); }
              }}><Icon name="refresh" size={16} />Consultar clases y habilitar formulario</Button></Stack>}
            <input className="form-input" placeholder="Nombre de clase (ej. HIIT VIP Evening) *" value={classForm.title} onChange={(e) => setClassForm({ ...classForm, title: e.target.value })} required />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input className="form-input" placeholder="Categoría" value={classForm.category} onChange={(e) => setClassForm({ ...classForm, category: e.target.value })} />
              <TextField select label="Entrenador" size="small" value={classForm.trainerAccountId} required
                onChange={(e) => setClassForm({ ...classForm, trainerAccountId: e.target.value })}>
                <MenuItem value="">Seleccionar entrenador</MenuItem>
                {trainers.map((trainer) => <MenuItem key={trainer.id} value={trainer.id}>{trainer.name}</MenuItem>)}
              </TextField>
            </div>
            <TextField select label="Espacio de entrenamiento" size="small" value={classForm.spaceId}
              onChange={event => setClassForm({ ...classForm, spaceId: event.target.value })} helperText="Opcional. El servidor comprueba sede, aforo y disponibilidad horaria.">
              <MenuItem value="">Sin espacio asignado</MenuItem>{spaces.map(space => <MenuItem key={space.id} value={space.id}>{space.name} · Aforo {space.capacity}</MenuItem>)}
            </TextField>
            <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 1fr', gap: '8px' }}>
              <input type="datetime-local" className="form-input" value={classForm.startsAt} onChange={(e) => setClassForm({ ...classForm, startsAt: e.target.value })} required />
              <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} aria-label="Duración en minutos" className="form-input" placeholder="Min" value={classForm.durationMinutes} onChange={(e) => { if (/^\d{0,3}$/.test(e.target.value)) setClassForm({ ...classForm, durationMinutes: e.target.value }); }} required />
              <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={4} aria-label="Cupo de participantes" className="form-input" placeholder="Cupos" value={classForm.capacity} onChange={(e) => { if (/^\d{0,4}$/.test(e.target.value)) setClassForm({ ...classForm, capacity: e.target.value }); }} required />
            </div>
            <Button type="submit" variant="primary" disabled={!branchId || !classForm.trainerAccountId || publishingClass || classResultUnknown}><Icon name="plus" size={16} />Publicar clase</Button>
          </form>
        )}

        {canCreateRoutine && (
          <form className="card" onSubmit={handleCreateRoutine} style={{ padding: '18px', display: 'grid', gap: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '15px', color: 'var(--color-gold)' }}>Nueva Rutina Oficial</h2>
            <input className="form-input" placeholder="Título de rutina *" value={routineForm.title} onChange={(e) => setRoutineForm({ ...routineForm, title: e.target.value })} required />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <input className="form-input" placeholder="Objetivo" value={routineForm.goal} onChange={(e) => setRoutineForm({ ...routineForm, goal: e.target.value })} />
              <select className="form-select" value={routineForm.level} onChange={(e) => setRoutineForm({ ...routineForm, level: e.target.value })}>
                <option value="PRINCIPIANTE">Principiante</option>
                <option value="INTERMEDIO">Intermedio</option>
                <option value="AVANZADO">Avanzado</option>
              </select>
            </div>
            <select className="form-select" value={routineForm.exerciseId} onChange={(e) => setRoutineForm({ ...routineForm, exerciseId: e.target.value })}>
              <option value="">Ejercicio inicial base (opcional)…</option>
              {exercises.map((ex) => <option key={ex.id} value={ex.id}>{ex.name} · {ex.muscleGroup}</option>)}
            </select>
            <Button type="submit" variant="primary"><Icon name="check-circle" size={16} />Guardar Rutina</Button>
          </form>
        )}
      </div>

      {(canReadRoster || canManageClasses) && branchId && <ClassReservationsPanel
        key={`reservations:${token}:${organizationId}:${branchId}`} token={token} organizationId={organizationId} branchId={branchId}
        canReadRoster={canReadRoster} canManage={canManageClasses} refreshKey={classesRefresh} initialClassId={initialClassId} />}
      <div className="card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="data-table">
          <thead>
            <tr><th>Rutina</th><th>Objetivo</th><th>Nivel</th><th>Duración</th><th>Ejercicios</th></tr>
          </thead>
          <tbody>
            {routines.map((r) => (
              <tr key={r.id}>
                <td><strong>{r.title}</strong></td>
                <td>{r.goal}</td>
                <td><Badge variant="neutral">{r.level}</Badge></td>
                <td>{r.durationMinutes} min</td>
                <td>{(r.items || []).length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {organizationId && branchId && hasPermission(user, 'training.classes.notifications') && <BenefitAgendaWorkspace scope={{ organizationId, branchId }} readOnly />}
      <Dialog open={Boolean(classProposal)} onClose={() => { if (!publishingClass) setClassProposal(null); }} fullWidth maxWidth="sm" aria-labelledby="class-publication-title">
        <DialogTitle id="class-publication-title">Confirmar publicación de clase</DialogTitle>
        <DialogContent><Stack sx={{ gap: 2 }}>
          <Typography fontWeight={600}>{classProposal?.title}</Typography>
          <Typography>{branches.find(branch => branch.id === classProposal?.branchId)?.name || 'Sede seleccionada'} · {classProposal?.startsAt?.replace('T', ' ')} (Lima)</Typography>
          <Typography>{classProposal?.durationMinutes} minutos · {classProposal?.capacity} participantes</Typography>
          <Typography>Espacio: {spaces.find(space => space.id === classProposal?.spaceId)?.name || 'Sin espacio asignado'}</Typography>
          <Typography variant="body2" color="text.secondary">La clase quedará disponible para reservas. El entrenador debe tener un turno de esta sede que cubra toda la clase. El servidor comprueba otras clases y citas de beneficios; si se elige una sala, también su aforo y horario.</Typography>
        </Stack></DialogContent>
        <DialogActions sx={{ p: 2, gap: 1, flexWrap: 'wrap' }}>
          <Button variant="secondary" disabled={publishingClass} onClick={() => setClassProposal(null)}>Cancelar</Button>
          <Button variant="primary" disabled={publishingClass} onClick={publishClass}><Icon name="check-circle" size={16} />{publishingClass ? 'Publicando…' : 'Confirmar publicación'}</Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
