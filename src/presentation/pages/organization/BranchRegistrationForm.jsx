import React, { useState } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { peruDepartments, peruProvinces, peruDistricts, selectedPeruLocation, locationLabel } from '../../../domain/model/peruUbigeo.js';
import { Icon } from '../../components/common/Icons.jsx';

const dayGroups = [
  { value:'weekdays', label:'Lunes a viernes', summary:'Lun–Vie' },
  { value:'saturday', label:'Lunes a sábado', summary:'Lun–Sáb' },
  { value:'daily', label:'Todos los días', summary:'Lun–Dom' },
  { value:'weekend', label:'Sábado y domingo', summary:'Sáb–Dom' },
];
const times = Array.from({ length:96 }, (_, index) => `${String(Math.floor(index / 4)).padStart(2,'0')}:${String(index % 4 * 15).padStart(2,'0')}`);
const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => 'se-' + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(6)), value => alphabet[value & 31]).join('').toLowerCase();

export default function BranchRegistrationForm({ submitting, onSubmit, onCancel }) {
  const [code] = useState(newCode);
  const [form, setForm] = useState({ name:'', department:'', province:'', district:'', address:'', capacity:'150', days:'weekdays', opening:'06:00', closing:'22:00', allDay:false });
  const [error, setError] = useState('');
  const change = (key,value) => { setError(''); setForm(previous => ({ ...previous, [key]:value })); };
  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    setError('');
    try {
      const location = selectedPeruLocation(form.department,form.province,form.district);
      const capacity = Number(form.capacity);
      if (!/^[0-9]+$/.test(form.capacity) || capacity < 1 || capacity > 100000) throw new Error('El aforo debe ser un número entero entre 1 y 100 000 personas.');
      if (!form.allDay && form.closing <= form.opening) throw new Error('El cierre debe ser posterior a la apertura. Revisa el horario seleccionado.');
      const group = dayGroups.find(row => row.value === form.days);
      if (!group) throw new Error('Selecciona los días de atención.');
      await onSubmit({ code, name:form.name.trim(), ...location, address:form.address.trim(), capacity,
        scheduleSummary:`${group.summary} ${form.allDay ? '24 horas' : `${form.opening}–${form.closing}`}` });
    } catch (problem) { setError(problem.message || 'No se pudo registrar la sede. Conserva el código y revisa el listado antes de reintentar.'); }
  }
  return <Box component="form" onSubmit={submit} sx={{ p:{ xs:2, sm:3 }, border:1, borderColor:'divider', borderRadius:1, bgcolor:'background.paper' }}>
    <Typography component="h2" variant="h6" sx={{ mb:2 }}>Registrar nueva sede</Typography>
    {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}
    <Box sx={{ display:'grid', gridTemplateColumns:{ xs:'1fr', sm:'repeat(2,minmax(0,1fr))' }, gap:2.5 }}>
      <TextField label="Código de sede" value={code} slotProps={{ input:{ readOnly:true } }} helperText="Este es el código con el que se registrará la sede." fullWidth />
      <TextField label="Nombre de sede" required value={form.name} onChange={event=>change('name',event.target.value)} disabled={submitting} slotProps={{ htmlInput:{ maxLength:150 } }} fullWidth />
      <TextField select label="Departamento" required value={form.department} disabled={submitting} fullWidth
        onChange={event=>{ setError(''); setForm(previous=>({ ...previous,department:event.target.value,province:'',district:'' })); }}>
        {peruDepartments.map(row=><MenuItem key={row.code} value={row.code}>{locationLabel(row.name)}</MenuItem>)}
      </TextField>
      <TextField select label="Ciudad / provincia" required value={form.province} disabled={submitting || !form.department} fullWidth
        onChange={event=>{ setError(''); setForm(previous=>({ ...previous,province:event.target.value,district:'' })); }}>
        {peruProvinces(form.department).map(row=><MenuItem key={row.code} value={row.code}>{locationLabel(row.name)}</MenuItem>)}
      </TextField>
      <TextField select label="Distrito" required value={form.district} disabled={submitting || !form.province} fullWidth onChange={event=>change('district',event.target.value)}>
        {peruDistricts(form.department,form.province).map(row=><MenuItem key={row.code} value={row.code}>{locationLabel(row.name)}</MenuItem>)}
      </TextField>
      <TextField label="Dirección" required value={form.address} onChange={event=>change('address',event.target.value)} disabled={submitting} slotProps={{ htmlInput:{ maxLength:250 } }} fullWidth />
      <TextField select label="Días de atención" value={form.days} disabled={submitting} fullWidth onChange={event=>change('days',event.target.value)}>
        {dayGroups.map(row=><MenuItem key={row.value} value={row.value}>{row.label}</MenuItem>)}
      </TextField>
      <TextField label="Aforo máximo" value={form.capacity} required disabled={submitting} fullWidth helperText="De 1 a 100 000 personas. Solo números enteros."
        onChange={event=>{ if (/^[0-9]*$/.test(event.target.value)) change('capacity',event.target.value); }}
        slotProps={{ htmlInput:{ inputMode:'numeric',pattern:'[0-9]*',maxLength:6 } }} />
      <Stack direction={{ xs:'column', sm:'row' }} sx={{ gap:2, alignItems:'flex-start' }}>
        {['opening','closing'].map(key=><TextField key={key} select label={key==='opening'?'Apertura':'Cierre'} value={form[key]} disabled={submitting || form.allDay} fullWidth onChange={event=>change(key,event.target.value)}>
          {times.map(time=><MenuItem key={time} value={time}>{time}</MenuItem>)}
        </TextField>)}
      </Stack>
      <FormControlLabel control={<Checkbox checked={form.allDay} disabled={submitting} onChange={event=>change('allDay',event.target.checked)} />} label="Atención las 24 horas" />
    </Box>
    <Stack direction="row" sx={{ justifyContent:'flex-end', gap:1.5, flexWrap:'wrap', mt:3 }}>
      <Button variant="outlined" disabled={submitting} onClick={onCancel} startIcon={<Icon name="x-circle" size={16}/>}>Cancelar</Button>
      <Button type="submit" variant="contained" disabled={submitting} startIcon={<Icon name="plus" size={16}/>}>{submitting?'Guardando…':'Crear Sede'}</Button>
    </Stack>
  </Box>;
}
