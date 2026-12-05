import { useApplicationServices } from '../../contexts/ApplicationContext.jsx';
import React,{useEffect,useState} from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';

import { Alert } from '../../components/common/Alert.jsx';
import { Button } from '../../components/common/Button.jsx';
import { FaqChannel } from '../../components/faq/FaqChannel.jsx';
import { utcTimeLabel,dateLabel,stateLabel } from '../../components/members/memberUtils.js';
import ProfilePage from '../profile/ProfilePage.jsx';
export default function MemberAppPage(){
  const { appSession, appProfile, changeMemberPassword } = useApplicationServices().member;

  const [showFaq, setShowFaq] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const {token,user,logout}=useAuth();const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[current,setCurrent]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  useEffect(()=>{let active=true;appSession(token).then(async s=>{if(!active)return;setSession(s);if(!s.mustChangePassword){const p=await appProfile(token);if(active)setProfile(p);}}).catch(e=>active&&setError(e.message));return()=>{active=false;};},[token]);
  async function change(e){e.preventDefault();if(password!==confirmation){setError('Las contraseñas nuevas no coinciden.');return;}setBusy(true);setError('');try{await changeMemberPassword({currentPassword:current,newPassword:password},token);logout();}catch(e){setError(e.message);}finally{setBusy(false);}}
  if (profile && session && !session.mustChangePassword && showFaq) {
    return (
      <main className="member-app">
        <header>
          <strong>GYM <span>VIP</span></strong>
          <Button variant="secondary" onClick={() => setShowFaq(false)}>Volver a mi cuenta</Button>
        </header>
        <p className="faq-muted">Catálogo de demostración guardado en este navegador.</p>
        <FaqChannel mode="member" />
      </main>
    );
  }
  if (profile && session && !session.mustChangePassword && showProfile) {
    return <main className="member-app"><ProfilePage embedded memberData={profile} onClose={() => setShowProfile(false)} /></main>;
  }
  return <main className="member-app"><header><strong>GYM <span>VIP</span></strong><div className="member-session-actions"><button type="button" className="member-session-profile" onClick={() => setShowProfile(true)} aria-label="Abrir mi perfil"><small>MI SESIÓN · VER PERFIL</small><b>{user?.email}</b><span>Socio</span></button><Button variant="secondary" onClick={logout}>Cerrar sesión</Button></div></header>{error&&<Alert variant="danger" message={error}/>}{!session&&!error&&<p role="status">Cargando tu cuenta…</p>}{session?.mustChangePassword?<section className="member-panel member-app-password"><header><h1>Configura tu contraseña</h1></header><form onSubmit={change}><p>Antes de consultar tu membresía, reemplaza la contraseña temporal.</p><label>Contraseña temporal<input className="form-input" type="password" required autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)}/></label><label>Nueva contraseña<input className="form-input" type="password" required minLength={12} maxLength={72} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Repetir nueva contraseña<input className="form-input" type="password" required minLength={12} maxLength={72} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)}/></label><p className="member-help">Mínimo 12 caracteres, mayúsculas, minúsculas y números. Al guardar, inicia sesión de nuevo.</p><Button type="submit" disabled={busy}>{busy?'Guardando…':'Guardar contraseña'}</Button></form></section>:profile&&<><h1>Hola, {profile.client.firstName}</h1><Button variant="secondary" onClick={() => setShowFaq(true)}>Preguntas frecuentes</Button><section className="member-summary-panel"><h2>{profile.coverage.planName||'Sin plan asignado'}</h2><span className={`member-status state-${profile.coverage.state.toLowerCase()}`}>{stateLabel(profile.coverage.state)}</span><p>Último día válido: {dateLabel(profile.coverage.lastIncludedDate)}</p><p>{profile.attendanceCount} asistencias registradas</p></section><section className="member-panel"><header><h2>Mis asistencias</h2></header><table className="member-table"><thead><tr><th>Fecha</th><th>Hora (Lima)</th></tr></thead><tbody>{profile.attendance.map(a=><tr key={a.id}><td>{dateLabel(a.attendance_date)}</td><td>{utcTimeLabel(a.checked_at_utc)}</td></tr>)}{!profile.attendance.length&&<tr><td colSpan={2} className="member-empty">Aún no tienes asistencias.</td></tr>}</tbody></table></section></>}</main>;
}
