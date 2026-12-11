const STORAGE_KEY = 'saludagenda.appointments.v1';
const SESSION_KEY = 'saludagenda.session.v1';
const API_BASE = '/api';
const authScreen = document.querySelector('#auth-screen');
const appShell = document.querySelector('#app-shell');
const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
let authMode = 'login';
let currentUser = null;
function setView(view) {
  appShell.classList.toggle('appointments-only', view === 'appointments');
  document.querySelectorAll('.topbar nav a[data-view]').forEach(link => {
    const active = link.dataset.view === view;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (view === 'appointments') document.querySelector('#citas').scrollIntoView({ behavior: 'smooth', block: 'start' });
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelectorAll('.topbar nav a[data-view]').forEach(link => {
  link.addEventListener('click', event => {
    event.preventDefault();
    setView(link.dataset.view);
    history.replaceState(null, '', link.getAttribute('href'));
  });
});

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    let message = 'No se pudo completar la operación.';
    try { message = (await response.json()).message || message; } catch {}
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}
async function showApp(user) {
  currentUser = user;
  authScreen.hidden = true;
  appShell.hidden = false;
  document.querySelector('#user-name').textContent = user.name;
  document.querySelector('#user-avatar').textContent = user.name.trim().charAt(0).toUpperCase();
  setView(location.hash === '#citas' ? 'appointments' : 'summary');
  appointments = await loadAppointments();
  render();
}
function showAuth() {
  currentUser = null;
  appShell.hidden = true;
  authScreen.hidden = false;
  loginForm.reset();
  registerForm.reset();
}
function switchAuthMode() {
  authMode = authMode === 'login' ? 'register' : 'login';
  const registering = authMode === 'register';
  loginForm.hidden = registering;
  registerForm.hidden = !registering;
  document.querySelector('#auth-title').textContent = registering ? 'Crea tu cuenta' : 'Inicia sesión';
  document.querySelector('#auth-subtitle').textContent = registering ? 'Regístrate para comenzar a organizar tus citas.' : 'Ingresa para administrar tus citas médicas.';
  document.querySelector('#switch-prompt').textContent = registering ? '¿Ya tienes una cuenta?' : '¿No tienes una cuenta?';
  document.querySelector('#switch-auth').textContent = registering ? 'Inicia sesión' : 'Regístrate';
  document.querySelector('#login-error').textContent = '';
  document.querySelector('#register-error').textContent = '';
}
document.querySelector('#switch-auth').addEventListener('click', switchAuthMode);
document.querySelectorAll('.password-toggle').forEach(button => {
  button.addEventListener('click', () => {
    const input = button.parentElement.querySelector('input');
    const showing = input.type === 'password';
    input.type = showing ? 'text' : 'password';
    button.setAttribute('aria-label', showing ? 'Ocultar contraseña' : 'Mostrar contraseña');
    button.setAttribute('aria-pressed', String(showing));
    button.textContent = showing ? '◎' : '◉';
  });
});
loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  const email = loginForm.elements.email.value.trim().toLowerCase();
  const password = loginForm.elements.password.value;
  try {
    const user = await apiRequest('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    await showApp(user);
  } catch (error) { document.querySelector('#login-error').textContent = error.message; }
});
registerForm.addEventListener('submit', async event => {
  event.preventDefault();
  const email = registerForm.elements.email.value.trim().toLowerCase();
  const userData = { name: registerForm.elements.name.value.trim(), email, password: registerForm.elements.password.value };
  try {
    const user = await apiRequest('/auth/register', { method: 'POST', body: JSON.stringify(userData) });
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    await showApp(user);
  } catch (error) { document.querySelector('#register-error').textContent = error.message; }
});
document.querySelector('#logout').addEventListener('click', () => {
  localStorage.removeItem(SESSION_KEY);
  showAuth();
});
const form = document.querySelector('#appointment-form');
const dialog = document.querySelector('#appointment-dialog');
const dateInput = form.elements.date;
const doctorSelect = form.elements.doctor;
const doctorsBySpecialty = {
  'Medicina general': ['Dra. Camila Ruiz', 'Dr. Andrés Herrera'],
  'Odontología': ['Dra. Valentina Rojas', 'Dr. Felipe Mora'],
  'Psicología': ['Dra. Laura Méndez', 'Dr. Santiago Gil'],
  'Pediatría': ['Dra. Natalia Castro', 'Dr. Mateo León'],
  'Dermatología': ['Dra. Paula Torres', 'Dr. Juan David López'],
};
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
dateInput.min = localToday;

async function loadAppointments() {
  if (!currentUser?.id) return [];
  return apiRequest(`/appointments?userId=${encodeURIComponent(currentUser.id)}`);
}
let appointments = [];
const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const dateLabel = value => new Intl.DateTimeFormat('es-CO',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(`${value}T12:00:00`));
const normalizeProfessional = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
function hasScheduleConflict(candidate) {
  return appointments.some(appointment =>
    appointment.id !== candidate.id &&
    appointment.userEmail === candidate.userEmail &&
    appointment.date === candidate.date &&
    appointment.time === candidate.time &&
    normalizeProfessional(appointment.doctor) === normalizeProfessional(candidate.doctor)
  );
}
function remainingLabel(appointment) {
  const target = new Date(`${appointment.date}T${appointment.time}:00`).getTime();
  const delta = target - Date.now();
  if (delta <= 0) return '<span class="countdown finished">Cita finalizada</span>';
  const totalMinutes = Math.floor(delta / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const label = days ? `${days} d ${hours} h` : hours ? `${hours} h ${minutes} min` : `${minutes} min`;
  return `<span class="countdown">${label}</span>`;
}

function render() {
  if (!currentUser) return;
  const query = document.querySelector('#search').value.trim().toLocaleLowerCase('es');
  const statusFilter = document.querySelector('#status-filter').value;
  const ownAppointments = appointments.filter(a => a.userEmail === currentUser.email);
  const sorted = [...ownAppointments].sort((a,b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  const visible = sorted.filter(a =>
    a.patient.toLocaleLowerCase('es').includes(query) &&
    (!statusFilter || a.status === statusFilter)
  );
  document.querySelector('#appointment-list').innerHTML = visible.map(a => `<tr>
    <td><strong>${escapeHtml(a.patient)}</strong><small>${escapeHtml(a.doctor)}</small></td>
    <td>${escapeHtml(a.specialty)}</td><td><strong>${dateLabel(a.date)}</strong><small>${escapeHtml(a.time)}</small></td>
    <td>${remainingLabel(a)}</td>
    <td><span class="badge ${a.status.toLowerCase()}">${a.status}</span></td>
    <td><div class="actions"><button class="row-action" data-action="view" data-id="${a.id}">Ver</button>${a.status==='Pendiente'?`<button class="row-action" data-action="confirm" data-id="${a.id}">Confirmar</button>`:''}<button class="row-action" data-action="edit" data-id="${a.id}">Editar</button><button class="row-action danger" data-action="cancel" data-id="${a.id}">Cancelar</button></div></td>
  </tr>`).join('');
  document.querySelector('#empty').classList.toggle('visible', visible.length===0);
  document.querySelector('#today-count').textContent=ownAppointments.filter(a=>a.date===localToday).length;
  document.querySelector('#pending-count').textContent=ownAppointments.filter(a=>a.status==='Pendiente').length;
  document.querySelector('#confirmed-count').textContent=ownAppointments.filter(a=>a.status==='Confirmada').length;
}
function updateDoctors(){
  const specialty=form.elements.specialty.value;
  const doctors=doctorsBySpecialty[specialty]||[];
  doctorSelect.innerHTML=doctors.length?'<option value="">Seleccionar profesional</option>'+doctors.map(name=>`<option>${escapeHtml(name)}</option>`).join(''):'<option value="">Primero elige especialidad</option>';
  doctorSelect.disabled=doctors.length===0;
  clearFieldError('specialty');
  clearFieldError('doctor');
}
let editingAppointmentId = null;
function openDialog(appointment = null){
  document.querySelector('#form-error').textContent='';
  form.reset();
  ['patient','specialty','doctor','date','time'].forEach(clearFieldError);
  editingAppointmentId=appointment?.id??null;updateDoctors();dateInput.min=localToday;
  if(appointment){form.elements.patient.value=appointment.patient;form.elements.specialty.value=appointment.specialty;updateDoctors();form.elements.doctor.value=appointment.doctor;form.elements.date.value=appointment.date;form.elements.time.value=appointment.time;form.elements.notes.value=appointment.notes||'';document.querySelector('#appointment-dialog h2').textContent='Editar cita';form.querySelector('button[type="submit"]').textContent='Guardar cambios';}
  else{document.querySelector('#appointment-dialog h2').textContent='Agendar una cita';form.querySelector('button[type="submit"]').textContent='Guardar cita';}
  dialog.showModal();form.elements.patient.focus();
}
form.elements.specialty.addEventListener('change',updateDoctors);
document.querySelector('#new-appointment').addEventListener('click',()=>openDialog());
document.querySelector('#empty-new').addEventListener('click',()=>openDialog());
document.querySelector('#close-dialog').addEventListener('click',()=>dialog.close());
document.querySelector('#cancel-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
const searchInput=document.querySelector('#search');
const clearSearchButton=document.querySelector('#clear-search');
searchInput.addEventListener('input',()=>{clearSearchButton.hidden=!searchInput.value;render();});
clearSearchButton.addEventListener('click',()=>{searchInput.value='';clearSearchButton.hidden=true;searchInput.focus();render();});
document.querySelector('#status-filter').addEventListener('change',render);

function setFieldError(name,message){
  const input=form.elements[name];
  const error=form.querySelector(`[data-error-for="${name}"]`);
  if(input)input.classList.toggle('field-invalid',Boolean(message));
  if(error)error.textContent=message||'';
}
function clearFieldError(name){setFieldError(name,'');}
['patient','specialty','doctor','date','time'].forEach(name=>{
  const input=form.elements[name];
  if(input)input.addEventListener(input.tagName==='SELECT'||input.type==='date'||input.type==='time'?'change':'input',()=>clearFieldError(name));
});

function validateAppointment(appointment){
  ['patient','specialty','doctor','date','time'].forEach(clearFieldError);
  let valid=true;
  if(appointment.patient.length<3){setFieldError('patient','Ingresa al menos 3 caracteres.');valid=false;}
  if(!appointment.specialty){setFieldError('specialty','Selecciona una especialidad.');valid=false;}
  if(!appointment.doctor){setFieldError('doctor','Selecciona un profesional.');valid=false;}
  if(!appointment.date){setFieldError('date','Selecciona una fecha.');valid=false;}
  else if(appointment.date<localToday){setFieldError('date','La fecha debe ser hoy o posterior.');valid=false;}
  if(!appointment.time){setFieldError('time','Selecciona una hora.');valid=false;}
  else if(appointment.date===localToday){
    const selected=new Date(`${appointment.date}T${appointment.time}:00`).getTime();
    if(selected<=Date.now()){setFieldError('time','La hora debe ser posterior a la actual.');valid=false;}
  }
  return valid;
}

let toastTimer;
function showToast(message){
  const toast=document.querySelector('#toast');
  toast.textContent=message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toast.classList.remove('visible'),3000);
}
function showAppointmentDetails(appointment){
  document.querySelector('#appointment-details-content').innerHTML=`
    <div class="details-grid">
      <div class="detail-item"><span>Paciente</span><strong>${escapeHtml(appointment.patient)}</strong></div>
      <div class="detail-item"><span>Estado</span><strong>${escapeHtml(appointment.status)}</strong></div>
      <div class="detail-item"><span>Especialidad</span><strong>${escapeHtml(appointment.specialty)}</strong></div>
      <div class="detail-item"><span>Profesional</span><strong>${escapeHtml(appointment.doctor)}</strong></div>
      <div class="detail-item"><span>Fecha</span><strong>${dateLabel(appointment.date)}</strong></div>
      <div class="detail-item"><span>Hora</span><strong>${escapeHtml(appointment.time)}</strong></div>
      <div class="detail-item full"><span>Observaciones</span><strong>${appointment.notes?escapeHtml(appointment.notes):'Sin observaciones'}</strong></div>
    </div>`;
  document.querySelector('#appointment-details').showModal();
}
const confirmDialog=document.querySelector('#confirm-dialog');
const confirmMessage=document.querySelector('#confirm-message');
let confirmResolver=null;
function askCancel(appointment){
  confirmMessage.textContent=`La cita de ${appointment.patient} se eliminará de la agenda. Esta acción no se puede deshacer.`;
  confirmDialog.showModal();
  return new Promise(resolve=>{confirmResolver=resolve;});
}
document.querySelector('#confirm-cancel').addEventListener('click',()=>{confirmDialog.close();if(confirmResolver){confirmResolver(false);confirmResolver=null;}});
document.querySelector('#confirm-accept').addEventListener('click',()=>{confirmDialog.close();if(confirmResolver){confirmResolver(true);confirmResolver=null;}});
confirmDialog.addEventListener('click',e=>{if(e.target===confirmDialog){confirmDialog.close();if(confirmResolver){confirmResolver(false);confirmResolver=null;}}});
form.addEventListener('submit',async e=>{
  e.preventDefault();
  const data=new FormData(form);
  const existing=editingAppointmentId?appointments.find(a=>a.id===editingAppointmentId&&a.userEmail===currentUser.email):null;
  const appointment={id:editingAppointmentId||crypto.randomUUID(),userId:currentUser.id,userEmail:currentUser.email,patient:data.get('patient').trim(),specialty:data.get('specialty'),doctor:data.get('doctor').trim(),date:data.get('date'),time:data.get('time'),notes:data.get('notes').trim(),status:existing?.status||'Pendiente'};
  document.querySelector('#form-error').textContent='';
  if(!validateAppointment(appointment)){
    document.querySelector('#form-error').textContent='Revisa los campos marcados antes de guardar.';
    return;
  }
  if(hasScheduleConflict(appointment)){
    const message=`${appointment.doctor} ya tiene una cita el ${dateLabel(appointment.date)} a las ${appointment.time}. Selecciona otro horario.`;
    setFieldError('time',message);
    document.querySelector('#form-error').textContent=message;
    return;
  }
  const wasEditing=Boolean(editingAppointmentId);
  try {
    if(wasEditing) await apiRequest(`/appointments/${editingAppointmentId}`, {method:'PUT',body:JSON.stringify(appointment)});
    else await apiRequest('/appointments', {method:'POST',body:JSON.stringify(appointment)});
    appointments=await loadAppointments();
  } catch(error) {
    document.querySelector('#form-error').textContent=error.message;
    return;
  }
  editingAppointmentId=null;
  render();
  dialog.close();
  showToast(wasEditing?'Los datos de la cita fueron actualizados.':'Cita registrada correctamente.');
  showAppointmentDetails(appointment);
});
document.querySelector('#appointment-list').addEventListener('click',async e=>{
  const button=e.target.closest('button[data-action]');if(!button)return;
  if(button.dataset.action==='view'){const appointment=appointments.find(a=>a.id===button.dataset.id&&a.userEmail===currentUser.email);if(appointment)showAppointmentDetails(appointment);return;}
  if(button.dataset.action==='edit'){const appointment=appointments.find(a=>a.id===button.dataset.id&&a.userEmail===currentUser.email);if(appointment)openDialog(appointment);return;}
  if(button.dataset.action==='cancel'){
    const appointment=appointments.find(a=>a.id===button.dataset.id&&a.userEmail===currentUser.email);
    if(!appointment||!(await askCancel(appointment)))return;
    try { await apiRequest(`/appointments/${button.dataset.id}?userId=${encodeURIComponent(currentUser.id)}`, {method:'DELETE'}); appointments=await loadAppointments(); }
    catch(error) { showToast(error.message); return; }
    showToast('Cita cancelada. La agenda se actualizó.');
  }
  if(button.dataset.action==='confirm') {
    const appointment=appointments.find(a=>a.id===button.dataset.id&&a.userEmail===currentUser.email);
    if(appointment) {
      try { await apiRequest(`/appointments/${appointment.id}`, {method:'PUT',body:JSON.stringify({...appointment,status:'Confirmada'})}); appointments=await loadAppointments(); showToast('Cita confirmada. Su estado cambió a Confirmada.'); }
      catch(error) { showToast(error.message); }
    }
  }
  render();
});
const detailsDialog=document.querySelector('#appointment-details');
document.querySelector('#close-details').addEventListener('click',()=>detailsDialog.close());
document.querySelector('#close-details-action').addEventListener('click',()=>detailsDialog.close());
detailsDialog.addEventListener('click',e=>{if(e.target===detailsDialog)detailsDialog.close();});
document.querySelector('#print-appointment').addEventListener('click',()=>window.print());
try {
  const savedUser = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  if (savedUser?.id) showApp(savedUser).catch(() => { localStorage.removeItem(SESSION_KEY); showAuth(); });
} catch { localStorage.removeItem(SESSION_KEY); }
window.setInterval(() => {
  if (currentUser) render();
}, 60000);
