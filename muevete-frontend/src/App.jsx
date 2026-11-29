// ==============================================================================
// ARCHIVO: App.jsx
// QUÉ HACE: Interfaz principal en React de MUÉVETE Pro: autenticación, panel
//           de estadísticas (incluyendo desglose de estados de socios), gestión
//           de socios (estados activo/no_abonado/baja y ciclo mensual), ingresos,
//           gastos, exportación CSV y notificaciones toast.
// COMUNICACIÓN: Consume la API de FastAPI a través de api.js usando Axios,
//               el token JWT y los helpers de error/estado.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import api, {
  setAuthToken,
  getAuthToken,
  clearAuthToken,
  getApiErrorMessage,
  iniciarCicloMensual,
  cambiarEstadoCliente,
} from './api';
import {
  Users,
  LogOut,
  PlusCircle,
  DollarSign,
  TrendingDown,
  Eye,
  BarChart2,
  Calendar,
  TrendingUp,
  Download,
  RefreshCw,
} from 'lucide-react';

function App() {
  const [token, setToken] = useState(getAuthToken() || '');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const [activeTab, setActiveTab] = useState('estadisticas');
  const [toast, setToast] = useState(null); // { tipo: 'ok' | 'error', mensaje: string }

  const mostrarToast = (mensaje, tipo = 'ok') => {
    setToast({ mensaje, tipo });
    setTimeout(() => {
      setToast((actual) => (actual?.mensaje === mensaje ? null : actual));
    }, 3500);
  };

  // --- CLIENTES ---
  const [clientes, setClientes] = useState([]);
  const [loadingClientes, setLoadingClientes] = useState(false);
  const [iniciandoCiclo, setIniciandoCiclo] = useState(false);
  const [searchTermClientes, setSearchTermClientes] = useState('');
  const [filtroEstadoCliente, setFiltroEstadoCliente] = useState('todos');
  const [ordenCliente, setOrdenCliente] = useState('nombre_asc');

  const [showClienteModal, setShowClienteModal] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [clienteAEditar, setClienteAEditar] = useState(null);
  const [clientePerfil, setClientePerfil] = useState(null);

  const [nuevoCliente, setNuevoCliente] = useState({
    nombre_apellidos: '',
    dni: '',
    telefono: '',
    telefono_secundario: '',
    correo: '',
    direccion: '',
    fecha_inscripcion: new Date().toISOString().split('T')[0],
    fecha_baja: '',
    observaciones: '',
    estado: 'activo',
  });

  // --- INGRESOS ---
  const [ingresos, setIngresos] = useState([]);
  const [loadingIngresos, setLoadingIngresos] = useState(false);
  const [mesSeleccionadoIngreso, setMesSeleccionadoIngreso] = useState(new Date().toISOString().slice(0, 7));
  const [diaSeleccionadoIngreso, setDiaSeleccionadoIngreso] = useState('');
  const [searchTermIngresos, setSearchTermIngresos] = useState('');
  const [filtroMetodoPagoIngreso, setFiltroMetodoPagoIngreso] = useState('todos');
  const [ordenIngreso, setOrdenIngreso] = useState('reciente');
  const [rangoExportIngresos, setRangoExportIngresos] = useState('mes'); // 'mes', 'ano', 'todo'

  const [showIngresoModal, setShowIngresoModal] = useState(false);
  const [isEditIngresoModalOpen, setIsEditIngresoModalOpen] = useState(false);
  const [ingresoAEditar, setIngresoAEditar] = useState(null);
  const [sugerenciasClientes, setSugerenciasClientes] = useState([]);

  const [nuevoIngreso, setNuevoIngreso] = useState({
    id_cliente: '',
    fecha: new Date().toISOString().split('T')[0],
    mes_correspondiente: new Date().toISOString().slice(0, 7),
    concepto: '',
    nombre_persona: '',
    metodo_pago: 'tarjeta',
    cantidad_total: '',
  });

  // --- GASTOS ---
  const [gastos, setGastos] = useState([]);
  const [loadingGastos, setLoadingGastos] = useState(false);
  const [mesSeleccionadoGasto, setMesSeleccionadoGasto] = useState(new Date().toISOString().slice(0, 7));
  const [searchTermGastos, setSearchTermGastos] = useState('');
  const [ordenGasto, setOrdenGasto] = useState('reciente');
  const [rangoExportGastos, setRangoExportGastos] = useState('mes'); // 'mes', 'ano', 'todo'

  const [showGastoModal, setShowGastoModal] = useState(false);
  const [isEditGastoModalOpen, setIsEditGastoModalOpen] = useState(false);
  const [gastoAEditar, setGastoAEditar] = useState(null);

  const [nuevoGasto, setNuevoGasto] = useState({
    fecha: new Date().toISOString().split('T')[0],
    mes_correspondiente: new Date().toISOString().slice(0, 7),
    descripcion: '',
    cantidad_total: '',
    metodo_pago: 'transferencia',
  });

  // --- BACKUPS ---
  const [haciendoBackup, setHaciendoBackup] = useState(false);
  const [estadoBackup, setEstadoBackup] = useState(''); // "ok" | "error" | ""

  const handleCopiaSeguridad = async () => {
    if (haciendoBackup) return;
    setHaciendoBackup(true);
    setEstadoBackup('');

    try {
      await api.post('/backup/forzar');
      setEstadoBackup('ok');
      mostrarToast('Copia de seguridad iniciada en segundo plano.', 'ok');
      setTimeout(() => setEstadoBackup(''), 4000);
    } catch (err) {
      setEstadoBackup('error');
      mostrarToast(getApiErrorMessage(err, 'Error al lanzar la copia de seguridad.'), 'error');
      setTimeout(() => setEstadoBackup(''), 5000);
    } finally {
      setHaciendoBackup(false);
    }
  };

  // --- ESTADÍSTICAS ---
  const [mesEstadistica, setMesEstadistica] = useState(new Date().toISOString().slice(0, 7));
  const [anoEstadistica, setAnoEstadistica] = useState(new Date().toISOString().slice(0, 4));

  // --- AUTH ---
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);
      const res = await api.post('/login', formData, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      setAuthToken(res.data.access_token);
      setToken(res.data.access_token);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Credenciales incorrectas.'));
    }
  };

  const handleLogout = () => {
    clearAuthToken();
    setToken('');
  };

  useEffect(() => {
    const onSesionExpirada = () => {
      setToken('');
      setError('Tu sesión ha caducado. Inicia sesión de nuevo.');
    };
    window.addEventListener('muevete:sesion-expirada', onSesionExpirada);
    return () => window.removeEventListener('muevete:sesion-expirada', onSesionExpirada);
  }, []);

  useEffect(() => {
    if (token) {
      fetchClientes();
      fetchIngresos();
      fetchGastos();
    }
  }, [token]);

  const fetchClientes = async () => {
    setLoadingClientes(true);
    try {
      const res = await api.get('/clientes');
      setClientes(res.data);
    } catch (err) {
      if (err.response?.status === 401) handleLogout();
      else mostrarToast(getApiErrorMessage(err, 'No se pudieron cargar los socios.'), 'error');
    } finally {
      setLoadingClientes(false);
    }
  };

  const fetchIngresos = async () => {
    setLoadingIngresos(true);
    try {
      const res = await api.get('/ingresos');
      setIngresos(res.data);
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrarToast(getApiErrorMessage(err, 'No se pudieron cargar los ingresos.'), 'error');
      }
    } finally {
      setLoadingIngresos(false);
    }
  };

  const fetchGastos = async () => {
    setLoadingGastos(true);
    try {
      const res = await api.get('/gastos');
      setGastos(res.data);
    } catch (err) {
      if (err.response?.status !== 401) {
        mostrarToast(getApiErrorMessage(err, 'No se pudieron cargar los gastos.'), 'error');
      }
    } finally {
      setLoadingGastos(false);
    }
  };

  // --- EXPORTAR A CSV CON SUMATORIOS ---
  const exportarSociosACSV = () => {
    if (!clientesFiltrados || clientesFiltrados.length === 0) {
      mostrarToast('No hay socios para exportar.', 'error');
      return;
    }
    const columnas = [
      { titulo: 'ID', campo: 'id_cliente' },
      { titulo: 'Nombre y Apellidos', campo: 'nombre_apellidos' },
      { titulo: 'DNI', campo: 'dni' },
      { titulo: 'Teléfono', campo: 'telefono' },
      { titulo: '2º Teléfono', campo: 'telefono_secundario' },
      { titulo: 'Correo', campo: 'correo' },
      { titulo: 'Dirección', campo: 'direccion' },
      { titulo: 'Fecha Inscripción', campo: 'fecha_inscripcion' },
      { titulo: 'Fecha Baja', campo: 'fecha_baja' },
      { titulo: 'Estado', campo: 'estado' },
      { titulo: 'Observaciones', campo: 'observaciones' },
    ];
    const cabecera = columnas.map((c) => c.titulo).join(';');
    const filas = clientesFiltrados.map((item) =>
      columnas.map((c) => `"${String(item[c.campo] || '').replace(/"/g, '""')}"`).join(';')
    );

    const totalSocios = clientesFiltrados.length;
    const totalActivos = clientesFiltrados.filter((c) => c.estado === 'activo').length;
    const totalNoAbonados = clientesFiltrados.filter((c) => c.estado === 'no_abonado').length;
    const totalBajas = clientesFiltrados.filter((c) => c.estado === 'baja').length;

    const resumen = [
      '',
      '"RESUMEN DE SOCIOS FILTRADOS"',
      `"Total Socios Filtrados";"${totalSocios}"`,
      `"Socios Activos";"${totalActivos}"`,
      `"Socios No Abonados";"${totalNoAbonados}"`,
      `"Socios de Baja";"${totalBajas}"`,
    ].join('\n');

    const contenidoCSV = '\uFEFF' + [cabecera, ...filas, '', resumen].join('\n');
    descargarArchivoCSV(contenidoCSV, 'socios_muevete');
    mostrarToast('Exportación de socios descargada.', 'ok');
  };

  const exportarIngresosACSV = () => {
    let datosExportar = ingresos;
    let sufijo = 'todos';
    if (rangoExportIngresos === 'mes') {
      datosExportar = ingresos.filter((i) => i.mes_correspondiente === mesSeleccionadoIngreso);
      sufijo = `mes_${mesSeleccionadoIngreso}`;
    } else if (rangoExportIngresos === 'ano') {
      const anoActual = mesSeleccionadoIngreso.slice(0, 4);
      datosExportar = ingresos.filter((i) => i.mes_correspondiente.startsWith(anoActual));
      sufijo = `ano_${anoActual}`;
    }

    if (!datosExportar || datosExportar.length === 0) {
      mostrarToast('No hay ingresos en el rango seleccionado.', 'error');
      return;
    }

    const columnas = [
      { titulo: 'ID Ingreso', campo: 'id_ingreso' },
      { titulo: 'Fecha', campo: 'fecha' },
      { titulo: 'Mes Correspondiente', campo: 'mes_correspondiente' },
      { titulo: 'Persona / Socio', campo: 'nombre_persona' },
      { titulo: 'Concepto', campo: 'concepto' },
      { titulo: 'Método de Pago', campo: 'metodo_pago' },
      { titulo: 'Cantidad (€)', campo: 'cantidad_total' },
    ];
    const cabecera = columnas.map((c) => c.titulo).join(';');
    const filas = datosExportar.map((item) =>
      columnas.map((c) => `"${String(item[c.campo] || '').replace(/"/g, '""')}"`).join(';')
    );

    const sumaTotal = datosExportar.reduce((acc, curr) => acc + Number(curr.cantidad_total || 0), 0);
    const filaTotal = `"";"";"";"";"";"SUMATORIO TOTAL:";"${sumaTotal.toFixed(2)} €"`;

    const contenidoCSV = '\uFEFF' + [cabecera, ...filas, filaTotal].join('\n');
    descargarArchivoCSV(contenidoCSV, `ingresos_${sufijo}`);
    mostrarToast('Exportación de ingresos descargada.', 'ok');
  };

  const exportarGastosACSV = () => {
    let datosExportar = gastos;
    let sufijo = 'todos';
    if (rangoExportGastos === 'mes') {
      datosExportar = gastos.filter((g) => g.mes_correspondiente === mesSeleccionadoGasto);
      sufijo = `mes_${mesSeleccionadoGasto}`;
    } else if (rangoExportGastos === 'ano') {
      const anoActual = mesSeleccionadoGasto.slice(0, 4);
      datosExportar = gastos.filter((g) => g.mes_correspondiente.startsWith(anoActual));
      sufijo = `ano_${anoActual}`;
    }

    if (!datosExportar || datosExportar.length === 0) {
      mostrarToast('No hay gastos en el rango seleccionado.', 'error');
      return;
    }

    const columnas = [
      { titulo: 'ID Gasto', campo: 'id_gasto' },
      { titulo: 'Fecha', campo: 'fecha' },
      { titulo: 'Mes Correspondiente', campo: 'mes_correspondiente' },
      { titulo: 'Descripción', campo: 'descripcion' },
      { titulo: 'Método de Pago', campo: 'metodo_pago' },
      { titulo: 'Cantidad (€)', campo: 'cantidad_total' },
    ];
    const cabecera = columnas.map((c) => c.titulo).join(';');
    const filas = datosExportar.map((item) =>
      columnas.map((c) => `"${String(item[c.campo] || '').replace(/"/g, '""')}"`).join(';')
    );

    const sumaTotal = datosExportar.reduce((acc, curr) => acc + Number(curr.cantidad_total || 0), 0);
    const filaTotal = `"";"";"";"SUMATORIO TOTAL:";"";"${sumaTotal.toFixed(2)} €"`;

    const contenidoCSV = '\uFEFF' + [cabecera, ...filas, filaTotal].join('\n');
    descargarArchivoCSV(contenidoCSV, `gastos_${sufijo}`);
    mostrarToast('Exportación de gastos descargada.', 'ok');
  };

  const descargarArchivoCSV = (contenido, nombreBase) => {
    const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${nombreBase}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // --- CRUD CLIENTES + ESTADOS + CICLO MENSUAL ---
  const handleCrearCliente = async (e) => {
    e.preventDefault();
    try {
      await api.post('/clientes', nuevoCliente);
      setShowClienteModal(false);
      setNuevoCliente({
        nombre_apellidos: '',
        dni: '',
        telefono: '',
        telefono_secundario: '',
        correo: '',
        direccion: '',
        fecha_inscripcion: new Date().toISOString().split('T')[0],
        fecha_baja: '',
        observaciones: '',
        estado: 'activo',
      });
      await fetchClientes();
      mostrarToast('Socio registrado con éxito.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al crear socio.'), 'error');
    }
  };

  const handleGuardarEdicionCliente = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/clientes/${clienteAEditar.id_cliente}`, clienteAEditar);
      setIsEditModalOpen(false);
      await fetchClientes();
      mostrarToast('Socio actualizado con éxito.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al actualizar socio.'), 'error');
    }
  };

  const handleCambiarEstadoSocio = async (cliente, nuevoEstado) => {
    if (nuevoEstado === 'baja') {
      const confirmado = window.confirm(`¿Dar de baja a ${cliente.nombre_apellidos}?`);
      if (!confirmado) return;
    }

    try {
      await cambiarEstadoCliente(cliente.id_cliente, nuevoEstado);
      await fetchClientes();
      mostrarToast(`Estado de ${cliente.nombre_apellidos} cambiado a "${nuevoEstado}".`, 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'No se pudo cambiar el estado del socio.'), 'error');
    }
  };

  const handleNuevoCicloMensual = async () => {
    if (iniciandoCiclo) return;
    const confirmado = window.confirm(
      '¿Iniciar nuevo ciclo mensual? Todos los socios en estado "activo" pasarán a "no_abonado".'
    );
    if (!confirmado) return;

    setIniciandoCiclo(true);
    try {
      const res = await iniciarCicloMensual();
      await fetchClientes();
      mostrarToast(res.mensaje || 'Ciclo mensual iniciado correctamente.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'No se pudo iniciar el ciclo mensual.'), 'error');
    } finally {
      setIniciandoCiclo(false);
    }
  };

  const handleEliminarCliente = async (id, nombre) => {
    if (!window.confirm(`¿Seguro que deseas eliminar a ${nombre}?`)) return;
    try {
      const res = await api.delete(`/clientes/${id}`);
      await fetchClientes();
      mostrarToast(res.data.mensaje || 'Socio eliminado correctamente.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'No se puede eliminar el socio.'), 'error');
    }
  };

  // --- CRUD INGRESOS ---
  const handleCambioNombreIngreso = (valor) => {
    setNuevoIngreso({ ...nuevoIngreso, nombre_persona: valor, id_cliente: '' });
    if (valor.trim().length > 0) {
      const filtrados = clientes.filter((c) =>
        c.nombre_apellidos.toLowerCase().includes(valor.toLowerCase())
      );
      setSugerenciasClientes(filtrados);
    } else {
      setSugerenciasClientes([]);
    }
  };

  const seleccionarClienteSugerido = (cli) => {
    setNuevoIngreso({
      ...nuevoIngreso,
      nombre_persona: cli.nombre_apellidos,
      id_cliente: cli.id_cliente,
    });
    setSugerenciasClientes([]);
  };

  const handleCrearIngreso = async (e) => {
    e.preventDefault();
    try {
      await api.post('/ingresos', {
        ...nuevoIngreso,
        id_cliente: nuevoIngreso.id_cliente ? parseInt(nuevoIngreso.id_cliente, 10) : null,
        cantidad_total: parseFloat(nuevoIngreso.cantidad_total),
      });
      setShowIngresoModal(false);
      setSugerenciasClientes([]);
      const habiaCliente = Boolean(nuevoIngreso.id_cliente);
      setNuevoIngreso({
        id_cliente: '',
        fecha: new Date().toISOString().split('T')[0],
        mes_correspondiente: mesSeleccionadoIngreso,
        concepto: '',
        nombre_persona: '',
        metodo_pago: 'tarjeta',
        cantidad_total: '',
      });
      await fetchIngresos();
      if (habiaCliente) {
        await fetchClientes();
      }
      mostrarToast('Ingreso registrado correctamente.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al registrar ingreso.'), 'error');
    }
  };

  const handleGuardarEdicionIngreso = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/ingresos/${ingresoAEditar.id_ingreso}`, {
        ...ingresoAEditar,
        cantidad_total: parseFloat(ingresoAEditar.cantidad_total),
      });
      setIsEditIngresoModalOpen(false);
      await fetchIngresos();
      mostrarToast('Ingreso actualizado.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al actualizar ingreso.'), 'error');
    }
  };

  const handleEliminarIngreso = async (id) => {
    if (!window.confirm('¿Eliminar este ingreso?')) return;
    try {
      await api.delete(`/ingresos/${id}`);
      await fetchIngresos();
      mostrarToast('Ingreso eliminado.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al eliminar ingreso.'), 'error');
    }
  };

  // --- CRUD GASTOS ---
  const handleCrearGasto = async (e) => {
    e.preventDefault();
    try {
      await api.post('/gastos', {
        ...nuevoGasto,
        cantidad_total: parseFloat(nuevoGasto.cantidad_total),
      });
      setShowGastoModal(false);
      setNuevoGasto({
        fecha: new Date().toISOString().split('T')[0],
        mes_correspondiente: mesSeleccionadoGasto,
        descripcion: '',
        cantidad_total: '',
        metodo_pago: 'transferencia',
      });
      await fetchGastos();
      mostrarToast('Gasto registrado correctamente.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al registrar gasto.'), 'error');
    }
  };

  const handleGuardarEdicionGasto = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/gastos/${gastoAEditar.id_gasto}`, {
        ...gastoAEditar,
        cantidad_total: parseFloat(gastoAEditar.cantidad_total),
      });
      setIsEditGastoModalOpen(false);
      await fetchGastos();
      mostrarToast('Gasto actualizado.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al actualizar gasto.'), 'error');
    }
  };

  const handleEliminarGasto = async (id) => {
    if (!window.confirm('¿Eliminar este gasto?')) return;
    try {
      await api.delete(`/gastos/${id}`);
      await fetchGastos();
      mostrarToast('Gasto eliminado.', 'ok');
    } catch (err) {
      mostrarToast(getApiErrorMessage(err, 'Error al eliminar gasto.'), 'error');
    }
  };

  // --- FILTROS Y ORDENACIONES ---
  const clientesFiltrados = clientes
    .filter((c) => {
      const texto = searchTermClientes.toLowerCase();
      const match =
        c.nombre_apellidos.toLowerCase().includes(texto) ||
        c.dni.toLowerCase().includes(texto) ||
        (c.correo && c.correo.toLowerCase().includes(texto));
      const matchEstado = filtroEstadoCliente === 'todos' || c.estado === filtroEstadoCliente;
      return match && matchEstado;
    })
    .sort((a, b) => {
      if (ordenCliente === 'nombre_asc') return a.nombre_apellidos.localeCompare(b.nombre_apellidos);
      if (ordenCliente === 'nombre_desc') return b.nombre_apellidos.localeCompare(a.nombre_apellidos);
      if (ordenCliente === 'inscripcion_reciente')
        return new Date(b.fecha_inscripcion || 0) - new Date(a.fecha_inscripcion || 0);
      if (ordenCliente === 'baja_reciente')
        return new Date(b.fecha_baja || 0) - new Date(a.fecha_baja || 0);
      return 0;
    });

  const ingresosDelMes = ingresos.filter((i) =>
    diaSeleccionadoIngreso
      ? i.fecha === diaSeleccionadoIngreso
      : !mesSeleccionadoIngreso ||
        i.mes_correspondiente === mesSeleccionadoIngreso ||
        (i.fecha && i.fecha.startsWith(mesSeleccionadoIngreso))
  );

  const ingresosFiltrados = ingresosDelMes
    .filter((i) => {
      const coincideNombre =
        !searchTermIngresos.trim() ||
        (i.nombre_persona || '').toLowerCase().includes(searchTermIngresos.toLowerCase());
      const coincideMetodo =
        filtroMetodoPagoIngreso === 'todos' || i.metodo_pago === filtroMetodoPagoIngreso;
      return coincideNombre && coincideMetodo;
    })
    .sort((a, b) => {
      if (ordenIngreso === 'mayor_cantidad') return (b.cantidad_total || 0) - (a.cantidad_total || 0);
      if (ordenIngreso === 'menor_cantidad') return (a.cantidad_total || 0) - (b.cantidad_total || 0);
      const fechaA = a.fecha || '';
      const fechaB = b.fecha || '';
      if (fechaA !== fechaB) {
        return ordenIngreso === 'reciente' ? fechaB.localeCompare(fechaA) : fechaA.localeCompare(fechaB);
      }
      return ordenIngreso === 'reciente'
        ? (b.id_ingreso || 0) - (a.id_ingreso || 0)
        : (a.id_ingreso || 0) - (b.id_ingreso || 0);
    });

  const totalIngresosMes = ingresosFiltrados.reduce(
    (acc, item) => acc + Number(item.cantidad_total || 0),
    0
  );

  const gastosDelMes = gastos.filter((g) => g.mes_correspondiente === mesSeleccionadoGasto);
  const gastosFiltrados = gastosDelMes
    .filter((g) => g.descripcion.toLowerCase().includes(searchTermGastos.toLowerCase()))
    .sort((a, b) => {
      if (ordenGasto === 'reciente') return new Date(b.fecha) - new Date(a.fecha);
      if (ordenGasto === 'antiguo') return new Date(a.fecha) - new Date(b.fecha);
      if (ordenGasto === 'mayor_cantidad') return b.cantidad_total - a.cantidad_total;
      if (ordenGasto === 'menor_cantidad') return a.cantidad_total - b.cantidad_total;
      return 0;
    });
  const totalGastosMes = gastosFiltrados.reduce((acc, curr) => acc + curr.cantidad_total, 0);

  // --- CÁLCULOS ESTADÍSTICAS ---
  const ingMesStats = ingresos
    .filter((i) => i.mes_correspondiente === mesEstadistica)
    .reduce((acc, curr) => acc + curr.cantidad_total, 0);
  const gasMesStats = gastos
    .filter((g) => g.mes_correspondiente === mesEstadistica)
    .reduce((acc, curr) => acc + curr.cantidad_total, 0);
  const benMesStats = ingMesStats - gasMesStats;

  const ingAnoStats = ingresos
    .filter((i) => i.mes_correspondiente.startsWith(anoEstadistica))
    .reduce((acc, curr) => acc + curr.cantidad_total, 0);
  const gasAnoStats = gastos
    .filter((g) => g.mes_correspondiente.startsWith(anoEstadistica))
    .reduce((acc, curr) => acc + curr.cantidad_total, 0);
  const benAnoStats = ingAnoStats - gasAnoStats;

  const [anoSel, mesSelNum] = mesEstadistica.split('-').map(Number);
  const diasEnMes = new Date(anoSel, mesSelNum, 0).getDate();
  const datosDiarios = Array.from({ length: diasEnMes }, (_, i) => {
    const diaStr = String(i + 1).padStart(2, '0');
    const fechaCompleta = `${mesEstadistica}-${diaStr}`;
    const ingDia = ingresos
      .filter((i) => i.fecha === fechaCompleta)
      .reduce((acc, curr) => acc + curr.cantidad_total, 0);
    const gasDia = gastos
      .filter((g) => g.fecha === fechaCompleta)
      .reduce((acc, curr) => acc + curr.cantidad_total, 0);
    return { dia: i + 1, ingresos: ingDia, gastos: gasDia };
  });
  const maxValDia = Math.max(...datosDiarios.map((d) => Math.max(d.ingresos, d.gastos)), 100);

  const mesesNombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const datosMensuales = mesesNombres.map((nombre, index) => {
    const mesStr = String(index + 1).padStart(2, '0');
    const mesKey = `${anoEstadistica}-${mesStr}`;
    const ingMes = ingresos
      .filter((i) => i.mes_correspondiente === mesKey)
      .reduce((acc, curr) => acc + curr.cantidad_total, 0);
    const gasMes = gastos
      .filter((g) => g.mes_correspondiente === mesKey)
      .reduce((acc, curr) => acc + curr.cantidad_total, 0);
    return { mes: nombre, ingresos: ingMes, gastos: gasMes, beneficio: ingMes - gasMes };
  });
  const maxValMes = Math.max(...datosMensuales.map((m) => Math.max(m.ingresos, m.gastos)), 100);

  const datosSociosDiarios = Array.from({ length: diasEnMes }, (_, i) => {
    const diaStr = String(i + 1).padStart(2, '0');
    const fechaCompleta = `${mesEstadistica}-${diaStr}`;
    const nuevosDia = clientes.filter((c) => c.fecha_inscripcion === fechaCompleta).length;
    const bajasDia = clientes.filter((c) => c.fecha_baja === fechaCompleta).length;
    return { dia: i + 1, nuevos: nuevosDia, bajas: bajasDia };
  });
  const maxSocDia = Math.max(...datosSociosDiarios.map((d) => Math.max(d.nuevos, d.bajas)), 5);
  const sociosNuevosMes = clientes.filter(
    (c) => c.fecha_inscripcion && c.fecha_inscripcion.startsWith(mesEstadistica)
  ).length;
  const sociosBajasMes = clientes.filter(
    (c) => c.fecha_baja && c.fecha_baja.startsWith(mesEstadistica)
  ).length;

  const sociosActivosActuales = clientes.filter((c) => c.estado === 'activo').length;
  const sociosNoAbonadosActuales = clientes.filter((c) => c.estado === 'no_abonado').length;
  const sociosBajaActuales = clientes.filter((c) => c.estado === 'baja').length;
  const sociosVigentesActuales = sociosActivosActuales + sociosNoAbonadosActuales;

  const datosSociosMensuales = mesesNombres.map((nombre, index) => {
    const mesStr = String(index + 1).padStart(2, '0');
    const mesKey = `${anoEstadistica}-${mesStr}`;
    const nuevosMes = clientes.filter(
      (c) => c.fecha_inscripcion && c.fecha_inscripcion.startsWith(mesKey)
    ).length;
    const bajasMes = clientes.filter(
      (c) => c.fecha_baja && c.fecha_baja.startsWith(mesKey)
    ).length;
    return { mes: nombre, nuevos: nuevosMes, bajas: bajasMes };
  });
  const maxSocMes = Math.max(...datosSociosMensuales.map((m) => Math.max(m.nuevos, m.bajas)), 5);
  const sociosNuevosAno = clientes.filter(
    (c) => c.fecha_inscripcion && c.fecha_inscripcion.startsWith(anoEstadistica)
  ).length;
  const sociosBajasAno = clientes.filter(
    (c) => c.fecha_baja && c.fecha_baja.startsWith(anoEstadistica)
  ).length;
  const sociosTotalHistorico = clientes.length;

  const badgeEstado = (estado) => {
    if (estado === 'activo') return 'bg-emerald-500/10 text-emerald-400';
    if (estado === 'no_abonado') return 'bg-amber-500/10 text-amber-400';
    return 'bg-rose-500/10 text-rose-400';
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 w-full">
        <div className="bg-slate-800 border border-slate-700 p-8 rounded-2xl shadow-2xl w-full max-w-md">
          <h1 className="text-3xl font-extrabold text-white text-center mb-2">MUÉVETE</h1>
          <p className="text-slate-400 text-sm text-center mb-6">Panel de Administración Pro</p>
          {error && (
            <div className="bg-red-500/10 border border-red-500 text-red-400 p-3 rounded-lg text-sm mb-4">
              {error}
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="text-slate-300 text-xs font-semibold uppercase block mb-1">
                Usuario
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white"
                required
              />
            </div>
            <div>
              <label className="text-slate-300 text-xs font-semibold uppercase block mb-1">
                Contraseña
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-white"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-3 rounded-lg"
            >
              Iniciar Sesión
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 pb-32 w-full">
      {/* NOTIFICACIÓN TOAST */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-2xl border ${
            toast.tipo === 'error'
              ? 'bg-rose-600 border-rose-400/40'
              : 'bg-emerald-600 border-emerald-400/40'
          }`}
        >
          {toast.mensaje}
        </div>
      )}

      <header className="bg-slate-800 border-b border-slate-700 px-8 py-4 flex flex-col md:flex-row justify-between items-center gap-4 shadow-md w-full">
        <div className="flex items-center space-x-3">
          <Users className="w-8 h-8 text-indigo-400" />
          <span className="text-xl font-bold">
            MUÉVETE <span className="text-indigo-400 text-sm font-normal">Gestión Pro</span>
          </span>
        </div>

        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-700">
          <button
            onClick={() => setActiveTab('estadisticas')}
            className={`px-4 py-1.5 rounded-lg text-sm ${
              activeTab === 'estadisticas' ? 'bg-indigo-600 text-white' : 'text-slate-400'
            }`}
          >
            Estadísticas
          </button>
          <button
            onClick={() => setActiveTab('clientes')}
            className={`px-4 py-1.5 rounded-lg text-sm ${
              activeTab === 'clientes' ? 'bg-indigo-600 text-white' : 'text-slate-400'
            }`}
          >
            Socios
          </button>
          <button
            onClick={() => setActiveTab('ingresos')}
            className={`px-4 py-1.5 rounded-lg text-sm ${
              activeTab === 'ingresos' ? 'bg-indigo-600 text-white' : 'text-slate-400'
            }`}
          >
            Ingresos
          </button>
          <button
            onClick={() => setActiveTab('gastos')}
            className={`px-4 py-1.5 rounded-lg text-sm ${
              activeTab === 'gastos' ? 'bg-indigo-600 text-white' : 'text-slate-400'
            }`}
          >
            Gastos
          </button>
        </div>

        <div className="flex items-center space-x-3 flex-wrap">
          {activeTab === 'clientes' && (
            <>
              <button
                type="button"
                onClick={handleNuevoCicloMensual}
                disabled={iniciandoCiclo}
                className="bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className="w-4 h-4" />
                {iniciandoCiclo ? 'Actualizando...' : 'Nuevo Mes'}
              </button>
              <button
                type="button"
                onClick={() => setShowClienteModal(true)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                Nuevo Socio
              </button>
            </>
          )}
          {activeTab === 'ingresos' && (
            <button
              type="button"
              onClick={() => setShowIngresoModal(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
            >
              <DollarSign className="w-4 h-4" />
              Nuevo Ingreso
            </button>
          )}
          {activeTab === 'gastos' && (
            <button
              type="button"
              onClick={() => setShowGastoModal(true)}
              className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2"
            >
              <TrendingDown className="w-4 h-4" />
              Nuevo Gasto
            </button>
          )}

          {estadoBackup === 'ok' && (
            <span className="text-xs text-emerald-400 font-medium whitespace-nowrap">
              Copia iniciada
            </span>
          )}
          {estadoBackup === 'error' && (
            <span className="text-xs text-rose-400 font-medium whitespace-nowrap">
              Error copia
            </span>
          )}

          <button
            type="button"
            onClick={handleCopiaSeguridad}
            disabled={haciendoBackup}
            className="bg-slate-700 hover:bg-slate-600 text-slate-200 px-3.5 py-2 rounded-lg text-sm flex items-center gap-2 transition disabled:opacity-50 whitespace-nowrap"
          >
            {haciendoBackup ? 'Copiando...' : 'Copia de seguridad'}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="bg-slate-700 hover:bg-red-500/20 text-slate-300 px-4 py-2 rounded-lg text-sm flex items-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Salir
          </button>
        </div>
      </header>

      <main className="w-full px-6 py-6 space-y-8">
        {/* --- ESTADÍSTICAS --- */}
        {activeTab === 'estadisticas' && (
          <div className="space-y-8 w-full">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-800 p-6 rounded-2xl border border-slate-700 shadow-xl w-full">
              <div>
                <h2 className="text-2xl font-bold flex items-center gap-2">
                  <BarChart2 className="text-indigo-400" /> Panel de Analítica y Gráficas Pro
                </h2>
                <p className="text-slate-400 text-sm mt-1">
                  Evolución detallada de finanzas y socios con cómputos interactivos.
                </p>
              </div>
              <div className="flex gap-4 flex-wrap">
                <div>
                  <label className="text-xs uppercase text-slate-400 font-semibold block mb-1">
                    Filtrar por Mes:
                  </label>
                  <input
                    type="month"
                    value={mesEstadistica}
                    onChange={(e) => setMesEstadistica(e.target.value)}
                    className="bg-slate-900 border border-slate-700 text-white text-sm px-3 py-2 rounded-lg focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs uppercase text-slate-400 font-semibold block mb-1">
                    Filtrar por Año:
                  </label>
                  <input
                    type="number"
                    value={anoEstadistica}
                    onChange={(e) => setAnoEstadistica(e.target.value)}
                    className="bg-slate-900 border border-slate-700 text-white text-sm px-3 py-2 rounded-lg w-28 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* RESUMEN ACTUAL DE ESTADOS DE SOCIOS */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
              <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow-lg flex flex-col justify-between">
                <span className="text-slate-400 text-xs uppercase font-semibold">
                  Cartera Vigente (Activos + No abonados)
                </span>
                <div className="flex items-baseline justify-between mt-2">
                  <span className="text-2xl font-bold text-indigo-400">
                    {sociosVigentesActuales}
                  </span>
                  <span className="text-xs text-slate-400">
                    {sociosVigentesActuales > 0
                      ? `${Math.round((sociosActivosActuales / sociosVigentesActuales) * 100)}% al día`
                      : '0% al día'}
                  </span>
                </div>
              </div>

              <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow-lg flex flex-col justify-between">
                <span className="text-slate-400 text-xs uppercase font-semibold">
                  Activos (Mes Abonado)
                </span>
                <span className="text-2xl font-bold text-emerald-400 mt-2">
                  {sociosActivosActuales}
                </span>
              </div>

              <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow-lg flex flex-col justify-between">
                <span className="text-slate-400 text-xs uppercase font-semibold">
                  No Abonados (Pendientes)
                </span>
                <span className="text-2xl font-bold text-amber-400 mt-2">
                  {sociosNoAbonadosActuales}
                </span>
              </div>

              <div className="bg-slate-800 border border-slate-700 p-5 rounded-2xl shadow-lg flex flex-col justify-between">
                <span className="text-slate-400 text-xs uppercase font-semibold">
                  Socios de Baja
                </span>
                <span className="text-2xl font-bold text-rose-400 mt-2">
                  {sociosBajaActuales}
                </span>
              </div>
            </div>

            {/* BLOQUE 1: EVOLUCIÓN FINANCIERA DIARIA */}
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-xl space-y-4 w-full">
              <div className="flex justify-between items-center flex-wrap gap-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-indigo-400" /> Evolución Financiera Diaria (
                  {mesEstadistica})
                </h3>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-emerald-500 rounded-sm inline-block"></span> Ingresos (€)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-rose-500 rounded-sm inline-block"></span> Gastos (€)
                  </span>
                </div>
              </div>
              <div className="w-full bg-slate-900/80 p-4 rounded-xl border border-slate-700 overflow-x-auto">
                <div className="flex items-end gap-2 h-52 w-full pt-6 pb-2 px-2 min-w-[800px]">
                  {datosDiarios.map((d) => {
                    const alturaIng = Math.min(
                      Math.max((d.ingresos / maxValDia) * 160, d.ingresos > 0 ? 6 : 0),
                      160
                    );
                    const alturaGas = Math.min(
                      Math.max((d.gastos / maxValDia) * 160, d.gastos > 0 ? 6 : 0),
                      160
                    );
                    return (
                      <div key={d.dia} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                        <div className="absolute -top-14 hidden group-hover:flex flex-col bg-slate-950 text-white text-[10px] p-2 rounded border border-slate-700 z-30 whitespace-nowrap shadow-xl">
                          <span>Día {d.dia}:</span>
                          <span className="text-emerald-400">+{d.ingresos.toFixed(2)} €</span>
                          <span className="text-rose-400">-{d.gastos.toFixed(2)} €</span>
                        </div>
                        <div className="w-full flex justify-center items-end gap-1 h-full">
                          <div
                            style={{ height: `${alturaIng}px` }}
                            className="w-2 bg-emerald-500 rounded-t hover:bg-emerald-400 transition-all"
                          ></div>
                          <div
                            style={{ height: `${alturaGas}px` }}
                            className="w-2 bg-rose-500 rounded-t hover:bg-rose-400 transition-all"
                          ></div>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-2">{d.dia}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Total Ingresos Mes:
                  </span>
                  <span className="text-lg font-bold text-emerald-400">
                    +{ingMesStats.toFixed(2)} €
                  </span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Total Gastos Mes:
                  </span>
                  <span className="text-lg font-bold text-rose-400">
                    -{gasMesStats.toFixed(2)} €
                  </span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Beneficio Neto Mes:
                  </span>
                  <span
                    className={`text-lg font-bold ${
                      benMesStats >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {benMesStats.toFixed(2)} €
                  </span>
                </div>
              </div>
            </div>

            {/* BLOQUE 2: EVOLUCIÓN FINANCIERA MENSUAL (ANUAL) */}
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-xl space-y-4 w-full">
              <div className="flex justify-between items-center flex-wrap gap-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" /> Evolución Financiera Mensual
                  (Año {anoEstadistica})
                </h3>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-emerald-500 rounded-sm inline-block"></span> Ingresos
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-rose-500 rounded-sm inline-block"></span> Gastos
                  </span>
                </div>
              </div>
              <div className="w-full bg-slate-900/80 p-4 rounded-xl border border-slate-700 overflow-x-auto">
                <div className="grid grid-cols-12 gap-3 h-52 w-full items-end pt-6 pb-2 min-w-[700px]">
                  {datosMensuales.map((m) => {
                    const hIng = Math.min(
                      Math.max((m.ingresos / maxValMes) * 140, m.ingresos > 0 ? 6 : 0),
                      140
                    );
                    const hGas = Math.min(
                      Math.max((m.gastos / maxValMes) * 140, m.gastos > 0 ? 6 : 0),
                      140
                    );
                    return (
                      <div key={m.mes} className="flex flex-col items-center h-full justify-end group relative">
                        <div className="absolute -top-14 hidden group-hover:flex flex-col bg-slate-950 text-white text-[10px] p-2 rounded border border-slate-700 z-30 whitespace-nowrap shadow-xl">
                          <span className="font-bold text-indigo-300">
                            {m.mes} {anoEstadistica}
                          </span>
                          <span className="text-emerald-400">Ing: +{m.ingresos.toFixed(2)} €</span>
                          <span className="text-rose-400">Gas: -{m.gastos.toFixed(2)} €</span>
                          <span className={m.beneficio >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                            Ben: {m.beneficio.toFixed(2)} €
                          </span>
                        </div>
                        <div className="w-full flex justify-center items-end gap-2 h-full">
                          <div
                            style={{ height: `${hIng}px` }}
                            className="w-3.5 bg-emerald-500 rounded-t transition-all hover:bg-emerald-400"
                          ></div>
                          <div
                            style={{ height: `${hGas}px` }}
                            className="w-3.5 bg-rose-500 rounded-t transition-all hover:bg-rose-400"
                          ></div>
                        </div>
                        <span className="text-xs font-semibold text-slate-300 mt-2">{m.mes}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Total Ingresos Año ({anoEstadistica}):
                  </span>
                  <span className="text-lg font-bold text-emerald-400">
                    +{ingAnoStats.toFixed(2)} €
                  </span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Total Gastos Año ({anoEstadistica}):
                  </span>
                  <span className="text-lg font-bold text-rose-400">
                    -{gasAnoStats.toFixed(2)} €
                  </span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Beneficio Neto Año ({anoEstadistica}):
                  </span>
                  <span
                    className={`text-lg font-bold ${
                      benAnoStats >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {benAnoStats.toFixed(2)} €
                  </span>
                </div>
              </div>
            </div>

            {/* BLOQUE 3: SOCIOS DIARIO */}
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-xl space-y-4 w-full">
              <div className="flex justify-between items-center flex-wrap gap-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-400" /> Evolución Diaria de Socios (Nuevos
                  vs Bajas en {mesEstadistica})
                </h3>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-emerald-500 rounded-sm inline-block"></span> Nuevos
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-amber-500 rounded-sm inline-block"></span> Bajas
                  </span>
                </div>
              </div>
              <div className="w-full bg-slate-900/80 p-4 rounded-xl border border-slate-700 overflow-x-auto">
                <div className="flex items-end gap-2 h-44 w-full pt-6 pb-2 px-2 min-w-[800px]">
                  {datosSociosDiarios.map((d) => {
                    const hNue = Math.min(
                      Math.max((d.nuevos / maxSocDia) * 120, d.nuevos > 0 ? 6 : 0),
                      120
                    );
                    const hBaj = Math.min(
                      Math.max((d.bajas / maxSocDia) * 120, d.bajas > 0 ? 6 : 0),
                      120
                    );
                    return (
                      <div key={d.dia} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                        <div className="absolute -top-12 hidden group-hover:flex flex-col bg-slate-950 text-white text-[10px] p-1.5 rounded border border-slate-700 z-30 whitespace-nowrap shadow-xl">
                          <span>Día {d.dia}:</span>
                          <span className="text-emerald-400">Nuevos: {d.nuevos}</span>
                          <span className="text-amber-400">Bajas: {d.bajas}</span>
                        </div>
                        <div className="w-full flex justify-center items-end gap-1 h-full">
                          <div style={{ height: `${hNue}px` }} className="w-2 bg-emerald-500 rounded-t"></div>
                          <div style={{ height: `${hBaj}px` }} className="w-2 bg-amber-500 rounded-t"></div>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-2">{d.dia}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Socios Nuevos (Mes):
                  </span>
                  <span className="text-lg font-bold text-emerald-400">+{sociosNuevosMes}</span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Socios de Baja (Mes):
                  </span>
                  <span className="text-lg font-bold text-amber-400">-{sociosBajasMes}</span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Socios Activos Actuales:
                  </span>
                  <span className="text-lg font-bold text-indigo-400">{sociosActivosActuales}</span>
                </div>
              </div>
            </div>

            {/* BLOQUE 4: SOCIOS MENSUAL */}
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-xl space-y-4 w-full">
              <div className="flex justify-between items-center flex-wrap gap-4">
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-400" /> Evolución Mensual de Socios (Año{' '}
                  {anoEstadistica})
                </h3>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-emerald-500 rounded-sm inline-block"></span> Nuevos
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 bg-amber-500 rounded-sm inline-block"></span> Bajas
                  </span>
                </div>
              </div>
              <div className="w-full bg-slate-900/80 p-4 rounded-xl border border-slate-700 overflow-x-auto">
                <div className="grid grid-cols-12 gap-3 h-44 w-full items-end pt-6 pb-2 min-w-[700px]">
                  {datosSociosMensuales.map((m) => {
                    const hNue = Math.min(
                      Math.max((m.nuevos / maxSocMes) * 120, m.nuevos > 0 ? 6 : 0),
                      120
                    );
                    const hBaj = Math.min(
                      Math.max((m.bajas / maxSocMes) * 120, m.bajas > 0 ? 6 : 0),
                      120
                    );
                    return (
                      <div key={m.mes} className="flex flex-col items-center h-full justify-end group relative">
                        <div className="absolute -top-12 hidden group-hover:flex flex-col bg-slate-950 text-white text-[10px] p-2 rounded border border-slate-700 z-30 whitespace-nowrap shadow-xl">
                          <span className="font-bold text-indigo-300">
                            {m.mes} {anoEstadistica}
                          </span>
                          <span className="text-emerald-400">Nuevos: {m.nuevos}</span>
                          <span className="text-amber-400">Bajas: {m.bajas}</span>
                        </div>
                        <div className="w-full flex justify-center items-end gap-2 h-full">
                          <div style={{ height: `${hNue}px` }} className="w-3.5 bg-emerald-500 rounded-t"></div>
                          <div style={{ height: `${hBaj}px` }} className="w-3.5 bg-amber-500 rounded-t"></div>
                        </div>
                        <span className="text-xs font-semibold text-slate-300 mt-2">{m.mes}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Total Nuevos ({anoEstadistica}):
                  </span>
                  <span className="text-lg font-bold text-emerald-400">+{sociosNuevosAno}</span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Total Bajas ({anoEstadistica}):
                  </span>
                  <span className="text-lg font-bold text-amber-400">-{sociosBajasAno}</span>
                </div>
                <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
                  <span className="text-slate-400 text-xs uppercase font-semibold">
                    Base Total Histórica:
                  </span>
                  <span className="text-lg font-bold text-indigo-400">{sociosTotalHistorico}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- CLIENTES --- */}
        {activeTab === 'clientes' && (
          <div className="w-full space-y-4">
            <div className="flex justify-between items-center gap-4 flex-wrap w-full">
              <h2 className="text-2xl font-bold">Directorio de Socios</h2>
              <div className="flex gap-3 flex-wrap items-center">
                <button
                  type="button"
                  onClick={exportarSociosACSV}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 font-semibold shadow"
                >
                  <Download className="w-4 h-4" /> Exportar Excel (Socios)
                </button>
                <input
                  type="text"
                  placeholder="Buscar socio..."
                  value={searchTermClientes}
                  onChange={(e) => setSearchTermClientes(e.target.value)}
                  className="bg-slate-800 border border-slate-700 px-3 py-2 rounded-lg text-sm text-white"
                />
                <select
                  value={filtroEstadoCliente}
                  onChange={(e) => setFiltroEstadoCliente(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="todos">Todos los estados</option>
                  <option value="activo">Activo</option>
                  <option value="no_abonado">No abonado</option>
                  <option value="baja">Baja</option>
                </select>
                <select
                  value={ordenCliente}
                  onChange={(e) => setOrdenCliente(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="nombre_asc">Nombre (A-Z)</option>
                  <option value="nombre_desc">Nombre (Z-A)</option>
                  <option value="inscripcion_reciente">Fecha Inscripción (Reciente)</option>
                  <option value="baja_reciente">Fecha Baja (Reciente)</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto shadow-xl w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-700/50 text-slate-400 text-xs uppercase">
                    <th className="p-4">ID</th>
                    <th className="p-4">Nombre y Apellidos</th>
                    <th className="p-4">Teléfono</th>
                    <th className="p-4">2º Teléfono</th>
                    <th className="p-4">Estado</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700 text-sm">
                  {loadingClientes ? (
                    <tr>
                      <td colSpan="6" className="p-6 text-center text-slate-400">
                        Cargando socios...
                      </td>
                    </tr>
                  ) : clientesFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-6 text-center text-slate-400">
                        No hay socios que coincidan con el filtro.
                      </td>
                    </tr>
                  ) : (
                    clientesFiltrados.map((c) => (
                      <tr key={c.id_cliente} className="hover:bg-slate-700/20">
                        <td className="p-4 text-slate-400">#{c.id_cliente}</td>
                        <td className="p-4 font-medium text-white">
                          <button
                            type="button"
                            onClick={() => setClientePerfil(c)}
                            className="hover:text-indigo-400 transition underline text-left flex items-center gap-1.5 font-semibold"
                          >
                            <Eye className="w-4 h-4 text-indigo-400" /> {c.nombre_apellidos}
                          </button>
                        </td>
                        <td className="p-4 text-slate-300">{c.telefono || '—'}</td>
                        <td className="p-4 text-slate-300">{c.telefono_secundario || '—'}</td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badgeEstado(
                              c.estado
                            )}`}
                          >
                            {c.estado}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-2 whitespace-nowrap">
                          {c.estado !== 'activo' && (
                            <button
                              type="button"
                              onClick={() => handleCambiarEstadoSocio(c, 'activo')}
                              className="bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 px-2.5 py-1 rounded text-xs font-medium"
                            >
                              Activar
                            </button>
                          )}
                          {c.estado !== 'no_abonado' && (
                            <button
                              type="button"
                              onClick={() => handleCambiarEstadoSocio(c, 'no_abonado')}
                              className="bg-amber-600/20 hover:bg-amber-600/40 text-amber-300 px-2.5 py-1 rounded text-xs font-medium"
                            >
                              No abonado
                            </button>
                          )}
                          {c.estado !== 'baja' && (
                            <button
                              type="button"
                              onClick={() => handleCambiarEstadoSocio(c, 'baja')}
                              className="bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 px-2.5 py-1 rounded text-xs font-medium"
                            >
                              Dar baja
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setClienteAEditar(c);
                              setIsEditModalOpen(true);
                            }}
                            className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 px-3 py-1 rounded text-xs font-medium"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminarCliente(c.id_cliente, c.nombre_apellidos)}
                            className="bg-red-500/20 hover:bg-red-500/40 text-red-300 px-3 py-1 rounded text-xs font-medium"
                          >
                            Borrar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* --- INGRESOS --- */}
        {activeTab === 'ingresos' && (
          <div className="w-full space-y-4">
            <div className="flex justify-between items-center mb-6 gap-4 flex-wrap w-full">
              <h2 className="text-2xl font-bold">Control de Ingresos</h2>
              <div className="flex gap-3 flex-wrap items-center">
                <select
                  value={rangoExportIngresos}
                  onChange={(e) => setRangoExportIngresos(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="mes">Exportar Mes Actual</option>
                  <option value="ano">Exportar Año Actual</option>
                  <option value="todo">Exportar Todo (Histórico)</option>
                </select>

                <button
                  type="button"
                  onClick={exportarIngresosACSV}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 font-semibold shadow"
                >
                  <Download className="w-4 h-4" /> Exportar Excel (Ingresos)
                </button>

                <input
                  type="month"
                  value={mesSeleccionadoIngreso}
                  onChange={(e) => {
                    setMesSeleccionadoIngreso(e.target.value);
                    setDiaSeleccionadoIngreso('');
                  }}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                />

                <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5">
                  <span className="text-xs text-slate-400">Día:</span>
                  <input
                    type="date"
                    value={diaSeleccionadoIngreso}
                    onChange={(e) => setDiaSeleccionadoIngreso(e.target.value)}
                    className="bg-transparent text-sm text-white focus:outline-none"
                  />
                  {diaSeleccionadoIngreso && (
                    <button
                      type="button"
                      onClick={() => setDiaSeleccionadoIngreso('')}
                      className="text-xs text-slate-400 hover:text-white px-1"
                      title="Limpiar día"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Filtrar por nombre..."
                  value={searchTermIngresos}
                  onChange={(e) => setSearchTermIngresos(e.target.value)}
                  className="bg-slate-800 border border-slate-700 px-3 py-2 rounded-lg text-sm text-white"
                />

                <select
                  value={filtroMetodoPagoIngreso}
                  onChange={(e) => setFiltroMetodoPagoIngreso(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="todos">Todos los métodos</option>
                  <option value="tarjeta">Tarjeta</option>
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="bizum">Bizum</option>
                  <option value="bono">Bono</option>
                </select>

                <select
                  value={ordenIngreso}
                  onChange={(e) => setOrdenIngreso(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="reciente">Más reciente</option>
                  <option value="antiguo">Más antiguo</option>
                  <option value="mayor_cantidad">Mayor cantidad (€)</option>
                  <option value="menor_cantidad">Menor cantidad (€)</option>
                </select>
              </div>
            </div>

            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-visible shadow-xl mb-6 w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-700/50 text-slate-400 text-xs uppercase">
                    <th className="p-4">Fecha</th>
                    <th className="p-4">Persona / Socio</th>
                    <th className="p-4">Concepto</th>
                    <th className="p-4">Método</th>
                    <th className="p-4">Cantidad</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700 text-sm">
                  {loadingIngresos ? (
                    <tr>
                      <td colSpan="6" className="p-6 text-center text-slate-400">
                        Cargando ingresos...
                      </td>
                    </tr>
                  ) : (
                    ingresosFiltrados.map((i) => (
                      <tr key={i.id_ingreso} className="hover:bg-slate-700/20">
                        <td className="p-4 text-slate-300">{i.fecha}</td>
                        <td className="p-4 font-medium text-white">{i.nombre_persona}</td>
                        <td className="p-4 text-slate-300">{i.concepto}</td>
                        <td className="p-4">
                          <span className="bg-slate-700 px-2 py-0.5 rounded text-xs uppercase">
                            {i.metodo_pago}
                          </span>
                        </td>
                        <td className="p-4 font-semibold text-emerald-400">
                          +{Number(i.cantidad_total || 0).toFixed(2)} €
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIngresoAEditar(i);
                              setIsEditIngresoModalOpen(true);
                            }}
                            className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 px-3 py-1 rounded text-xs font-medium"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminarIngreso(i.id_ingreso)}
                            className="bg-red-500/20 hover:bg-red-500/40 text-red-300 px-3 py-1 rounded text-xs font-medium"
                          >
                            Borrar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                <tfoot>
                  <tr className="bg-slate-700/30 border-t border-slate-700 font-bold">
                    <td colSpan="4" className="p-4 text-right text-slate-300 uppercase text-xs">
                      Sumatorio Total ({diaSeleccionadoIngreso || mesSeleccionadoIngreso || 'Todos'}):
                    </td>
                    <td className="p-4 text-emerald-400 text-lg">
                      +{totalIngresosMes.toFixed(2)} €
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* --- GASTOS --- */}
        {activeTab === 'gastos' && (
          <div className="w-full space-y-4">
            <div className="flex justify-between items-center mb-6 gap-4 flex-wrap w-full">
              <h2 className="text-2xl font-bold">Control de Gastos</h2>
              <div className="flex gap-3 flex-wrap items-center">
                <select
                  value={rangoExportGastos}
                  onChange={(e) => setRangoExportGastos(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="mes">Exportar Mes Actual</option>
                  <option value="ano">Exportar Año Actual</option>
                  <option value="todo">Exportar Todo (Histórico)</option>
                </select>
                <button
                  type="button"
                  onClick={exportarGastosACSV}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm flex items-center gap-2 font-semibold shadow"
                >
                  <Download className="w-4 h-4" /> Exportar Excel (Gastos)
                </button>
                <input
                  type="month"
                  value={mesSeleccionadoGasto}
                  onChange={(e) => setMesSeleccionadoGasto(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                />
                <input
                  type="text"
                  placeholder="Filtrar descripción..."
                  value={searchTermGastos}
                  onChange={(e) => setSearchTermGastos(e.target.value)}
                  className="bg-slate-800 border border-slate-700 px-3 py-2 rounded-lg text-sm text-white"
                />
                <select
                  value={ordenGasto}
                  onChange={(e) => setOrdenGasto(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-sm text-white rounded-lg px-3 py-2"
                >
                  <option value="reciente">Más reciente</option>
                  <option value="antiguo">Más antiguo</option>
                  <option value="mayor_cantidad">Mayor cantidad (€)</option>
                  <option value="menor_cantidad">Menor cantidad (€)</option>
                </select>
              </div>
            </div>
            <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-visible shadow-xl mb-6 w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-700/50 text-slate-400 text-xs uppercase">
                    <th className="p-4">Fecha</th>
                    <th className="p-4">Descripción</th>
                    <th className="p-4">Método</th>
                    <th className="p-4">Cantidad</th>
                    <th className="p-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700 text-sm">
                  {loadingGastos ? (
                    <tr>
                      <td colSpan="5" className="p-6 text-center text-slate-400">
                        Cargando gastos...
                      </td>
                    </tr>
                  ) : (
                    gastosFiltrados.map((g) => (
                      <tr key={g.id_gasto} className="hover:bg-slate-700/20">
                        <td className="p-4 text-slate-300">{g.fecha}</td>
                        <td className="p-4 font-medium text-white">{g.descripcion}</td>
                        <td className="p-4 text-slate-300 uppercase text-xs">{g.metodo_pago}</td>
                        <td className="p-4 font-semibold text-rose-400">
                          -{Number(g.cantidad_total || 0).toFixed(2)} €
                        </td>
                        <td className="p-4 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => {
                              setGastoAEditar(g);
                              setIsEditGastoModalOpen(true);
                            }}
                            className="bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 px-3 py-1 rounded text-xs font-medium"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEliminarGasto(g.id_gasto)}
                            className="bg-red-500/20 hover:bg-red-500/40 text-red-300 px-3 py-1 rounded text-xs font-medium"
                          >
                            Borrar
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-700/30 border-t border-slate-700 font-bold">
                    <td colSpan="3" className="p-4 text-right text-slate-300 uppercase text-xs">
                      Sumatorio Total ({mesSeleccionadoGasto}):
                    </td>
                    <td className="p-4 text-rose-400 text-lg">-{totalGastosMes.toFixed(2)} €</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* MODAL: NUEVO SOCIO */}
      {showClienteModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl my-8">
            <h3 className="text-xl font-bold text-white mb-4">Registrar Nuevo Socio</h3>
            <form onSubmit={handleCrearCliente} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Nombre y Apellidos *
                </label>
                <input
                  type="text"
                  required
                  value={nuevoCliente.nombre_apellidos}
                  onChange={(e) =>
                    setNuevoCliente({ ...nuevoCliente, nombre_apellidos: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    DNI *
                  </label>
                  <input
                    type="text"
                    required
                    value={nuevoCliente.dni}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, dni: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={nuevoCliente.telefono}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, telefono: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    2º Teléfono
                  </label>
                  <input
                    type="text"
                    value={nuevoCliente.telefono_secundario}
                    onChange={(e) =>
                      setNuevoCliente({ ...nuevoCliente, telefono_secundario: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={nuevoCliente.correo}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, correo: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={nuevoCliente.direccion}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, direccion: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Fecha Inscripción
                  </label>
                  <input
                    type="date"
                    value={nuevoCliente.fecha_inscripcion}
                    onChange={(e) =>
                      setNuevoCliente({ ...nuevoCliente, fecha_inscripcion: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Estado
                  </label>
                  <select
                    value={nuevoCliente.estado}
                    onChange={(e) => setNuevoCliente({ ...nuevoCliente, estado: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="activo">Activo</option>
                    <option value="no_abonado">No abonado</option>
                    <option value="baja">Baja</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Observaciones
                </label>
                <textarea
                  value={nuevoCliente.observaciones}
                  onChange={(e) => setNuevoCliente({ ...nuevoCliente, observaciones: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  rows="2"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowClienteModal(false)}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-300 px-4 py-2 rounded-lg text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow"
                >
                  Guardar Socio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: FICHA DE PERFIL DEL CLIENTE */}
      {clientePerfil && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
              Ficha de Socio{' '}
              <span className="text-indigo-400 font-mono text-sm">#{clientePerfil.id_cliente}</span>
            </h3>
            <div className="space-y-3 mt-4 text-sm text-slate-300 bg-slate-900/60 p-4 rounded-xl border border-slate-700">
              <p>
                <strong className="text-slate-400">Nombre y Apellidos:</strong>{' '}
                {clientePerfil.nombre_apellidos}
              </p>
              <p>
                <strong className="text-slate-400">DNI:</strong> {clientePerfil.dni}
              </p>
              <p>
                <strong className="text-slate-400">Teléfono:</strong> {clientePerfil.telefono || '—'}
              </p>
              <p>
                <strong className="text-slate-400">2º Teléfono:</strong>{' '}
                {clientePerfil.telefono_secundario || '—'}
              </p>
              <p>
                <strong className="text-slate-400">Correo Electrónico:</strong>{' '}
                {clientePerfil.correo || '—'}
              </p>
              <p>
                <strong className="text-slate-400">Dirección:</strong>{' '}
                {clientePerfil.direccion || '—'}
              </p>
              <p>
                <strong className="text-slate-400">Fecha de Alta:</strong>{' '}
                {clientePerfil.fecha_inscripcion || '—'}
              </p>
              <p>
                <strong className="text-slate-400">Fecha de Baja:</strong>{' '}
                {clientePerfil.fecha_baja || '—'}
              </p>
              <p>
                <strong className="text-slate-400">Estado:</strong>{' '}
                <span className="text-emerald-400 font-semibold">{clientePerfil.estado}</span>
              </p>
              <p>
                <strong className="text-slate-400">Observaciones:</strong>{' '}
                {clientePerfil.observaciones || 'Sin observaciones'}
              </p>
            </div>
            <div className="flex justify-end mt-6">
              <button
                type="button"
                onClick={() => setClientePerfil(null)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-lg text-sm font-medium"
              >
                Cerrar Ficha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR SOCIO */}
      {isEditModalOpen && clienteAEditar && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl my-8">
            <h3 className="text-xl font-bold text-white mb-4">
              Editar Socio #{clienteAEditar.id_cliente}
            </h3>
            <form onSubmit={handleGuardarEdicionCliente} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Nombre y Apellidos *
                </label>
                <input
                  type="text"
                  required
                  value={clienteAEditar.nombre_apellidos || ''}
                  onChange={(e) =>
                    setClienteAEditar({ ...clienteAEditar, nombre_apellidos: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    DNI *
                  </label>
                  <input
                    type="text"
                    required
                    value={clienteAEditar.dni || ''}
                    onChange={(e) => setClienteAEditar({ ...clienteAEditar, dni: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Teléfono
                  </label>
                  <input
                    type="text"
                    value={clienteAEditar.telefono || ''}
                    onChange={(e) =>
                      setClienteAEditar({ ...clienteAEditar, telefono: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    2º Teléfono
                  </label>
                  <input
                    type="text"
                    value={clienteAEditar.telefono_secundario || ''}
                    onChange={(e) =>
                      setClienteAEditar({ ...clienteAEditar, telefono_secundario: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={clienteAEditar.correo || ''}
                    onChange={(e) => setClienteAEditar({ ...clienteAEditar, correo: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Dirección
                </label>
                <input
                  type="text"
                  value={clienteAEditar.direccion || ''}
                  onChange={(e) =>
                    setClienteAEditar({ ...clienteAEditar, direccion: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Fecha de Baja
                  </label>
                  <input
                    type="date"
                    value={clienteAEditar.fecha_baja || ''}
                    onChange={(e) =>
                      setClienteAEditar({ ...clienteAEditar, fecha_baja: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Estado
                  </label>
                  <select
                    value={clienteAEditar.estado || 'activo'}
                    onChange={(e) =>
                      setClienteAEditar({ ...clienteAEditar, estado: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="activo">Activo</option>
                    <option value="no_abonado">No abonado</option>
                    <option value="baja">Baja</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Observaciones
                </label>
                <textarea
                  value={clienteAEditar.observaciones || ''}
                  onChange={(e) =>
                    setClienteAEditar({ ...clienteAEditar, observaciones: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  rows="2"
                ></textarea>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-300 px-4 py-2 rounded-lg text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow"
                >
                  Guardar Cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NUEVO INGRESO */}
      {showIngresoModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Registrar Nuevo Ingreso</h3>
            <form onSubmit={handleCrearIngreso} className="space-y-4 relative">
              <div className="relative">
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Persona / Socio *
                </label>
                <input
                  type="text"
                  required
                  value={nuevoIngreso.nombre_persona}
                  onChange={(e) => handleCambioNombreIngreso(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  placeholder="Escribe nombre o socio..."
                  autoComplete="off"
                />
                {sugerenciasClientes.length > 0 && (
                  <ul className="absolute left-0 right-0 bg-slate-900 border border-indigo-500 rounded-lg mt-1 max-h-40 overflow-y-auto z-30 shadow-2xl">
                    {sugerenciasClientes.map((cli) => (
                      <li
                        key={cli.id_cliente}
                        onClick={() => seleccionarClienteSugerido(cli)}
                        className="px-3 py-2 hover:bg-indigo-600/30 cursor-pointer text-sm text-slate-200 border-b border-slate-800 last:border-none flex justify-between"
                      >
                        <span>{cli.nombre_apellidos}</span>
                        <span className="text-xs text-indigo-400 font-mono">
                          ID: #{cli.id_cliente}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Concepto *
                </label>
                <input
                  type="text"
                  required
                  value={nuevoIngreso.concepto}
                  onChange={(e) => setNuevoIngreso({ ...nuevoIngreso, concepto: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  placeholder="Cuota mensual / Evento"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Cantidad (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={nuevoIngreso.cantidad_total}
                    onChange={(e) =>
                      setNuevoIngreso({ ...nuevoIngreso, cantidad_total: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                    placeholder="35.00"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Método de Pago *
                  </label>
                  <select
                    value={nuevoIngreso.metodo_pago}
                    onChange={(e) =>
                      setNuevoIngreso({ ...nuevoIngreso, metodo_pago: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="tarjeta">Tarjeta</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="bizum">Bizum</option>
                    <option value="bono">Bono</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={nuevoIngreso.fecha}
                    onChange={(e) => setNuevoIngreso({ ...nuevoIngreso, fecha: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Mes Correspondiente *
                  </label>
                  <input
                    type="month"
                    required
                    value={nuevoIngreso.mes_correspondiente}
                    onChange={(e) =>
                      setNuevoIngreso({ ...nuevoIngreso, mes_correspondiente: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowIngresoModal(false)}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-300 px-4 py-2 rounded-lg text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow"
                >
                  Guardar Ingreso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR INGRESO */}
      {isEditIngresoModalOpen && ingresoAEditar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md p-6">
            <h3 className="text-xl font-bold mb-4">Editar Ingreso #{ingresoAEditar.id_ingreso}</h3>
            <form onSubmit={handleGuardarEdicionIngreso} className="space-y-4">
              <div>
                <label className="text-xs uppercase text-slate-300">Persona *</label>
                <input
                  type="text"
                  required
                  value={ingresoAEditar.nombre_persona}
                  onChange={(e) =>
                    setIngresoAEditar({ ...ingresoAEditar, nombre_persona: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-300">Concepto *</label>
                <input
                  type="text"
                  required
                  value={ingresoAEditar.concepto}
                  onChange={(e) =>
                    setIngresoAEditar({ ...ingresoAEditar, concepto: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-300">Cantidad (€) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={ingresoAEditar.cantidad_total}
                  onChange={(e) =>
                    setIngresoAEditar({ ...ingresoAEditar, cantidad_total: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsEditIngresoModalOpen(false)}
                  className="bg-slate-700 px-4 py-2 rounded text-sm"
                >
                  Cancelar
                </button>
                <button type="submit" className="bg-indigo-600 px-4 py-2 rounded text-sm">
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NUEVO GASTO */}
      {showGastoModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-xl font-bold text-white mb-4">Registrar Nuevo Gasto</h3>
            <form onSubmit={handleCrearGasto} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                  Descripción *
                </label>
                <input
                  type="text"
                  required
                  value={nuevoGasto.descripcion}
                  onChange={(e) => setNuevoGasto({ ...nuevoGasto, descripcion: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  placeholder="Alquiler local / Factura luz"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Cantidad (€) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={nuevoGasto.cantidad_total}
                    onChange={(e) =>
                      setNuevoGasto({ ...nuevoGasto, cantidad_total: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                    placeholder="1200.00"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Método de Pago *
                  </label>
                  <select
                    value={nuevoGasto.metodo_pago}
                    onChange={(e) => setNuevoGasto({ ...nuevoGasto, metodo_pago: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  >
                    <option value="transferencia">Transferencia</option>
                    <option value="tarjeta">Tarjeta</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="bizum">Bizum</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={nuevoGasto.fecha}
                    onChange={(e) => setNuevoGasto({ ...nuevoGasto, fecha: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-slate-300 mb-1">
                    Mes Correspondiente *
                  </label>
                  <input
                    type="month"
                    required
                    value={nuevoGasto.mes_correspondiente}
                    onChange={(e) =>
                      setNuevoGasto({ ...nuevoGasto, mes_correspondiente: e.target.value })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowGastoModal(false)}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-300 px-4 py-2 rounded-lg text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow"
                >
                  Guardar Gasto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR GASTO */}
      {isEditGastoModalOpen && gastoAEditar && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-md p-6">
            <h3 className="text-xl font-bold mb-4">Editar Gasto #{gastoAEditar.id_gasto}</h3>
            <form onSubmit={handleGuardarEdicionGasto} className="space-y-4">
              <div>
                <label className="text-xs uppercase text-slate-300">Descripción *</label>
                <input
                  type="text"
                  required
                  value={gastoAEditar.descripcion}
                  onChange={(e) =>
                    setGastoAEditar({ ...gastoAEditar, descripcion: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                />
              </div>
              <div>
                <label className="text-xs uppercase text-slate-300">Cantidad (€) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={gastoAEditar.cantidad_total}
                  onChange={(e) =>
                    setGastoAEditar({ ...gastoAEditar, cantidad_total: e.target.value })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded p-2 text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => setIsEditGastoModalOpen(false)}
                  className="bg-slate-700 px-4 py-2 rounded text-sm"
                >
                  Cancelar
                </button>
                <button type="submit" className="bg-indigo-600 px-4 py-2 rounded text-sm">
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;