import { initializeApp } from "https://www.gstatic.com/firebasejs/11.9.1/firebase-app.js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase.js";

const hasPlaceholderConfig = Object.values(firebaseConfig).some((value) => String(value).includes("TU_"));
const app = hasPlaceholderConfig ? null : initializeApp(firebaseConfig);
const db = app ? getFirestore(app) : null;

const state = {
  groups: [],
  observationsByGroup: new Map(),
  selectedGroupId: null,
  editingGroupId: null,
  editingObservationId: null,
  observationUnsubscribe: null
};

const groupForm = document.querySelector("#group-form");
const groupFormTitle = document.querySelector("#group-form-title");
const groupCancelButton = document.querySelector("#group-cancel");
const groupList = document.querySelector("#group-list");
const groupSearch = document.querySelector("#group-search");

const detailTitle = document.querySelector("#detail-title");
const detailMeta = document.querySelector("#detail-meta");
const emptyDetail = document.querySelector("#empty-detail");
const groupDetail = document.querySelector("#group-detail");
const summaryName = document.querySelector("#summary-name");
const summaryCourse = document.querySelector("#summary-course");
const summaryDescription = document.querySelector("#summary-description");
const summaryMembers = document.querySelector("#summary-members");

const observationForm = document.querySelector("#observation-form");
const observationFormTitle = document.querySelector("#observation-form-title");
const observationCancelButton = document.querySelector("#observation-cancel");
const observationList = document.querySelector("#observation-list");

const groupTemplate = document.querySelector("#group-card-template");
const observationTemplate = document.querySelector("#observation-template");

function formatDate(value) {
  if (!value) return "Sin fecha";

  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return new Intl.DateTimeFormat("es-AR", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function normalizeText(value) {
  return value?.trim() ?? "";
}

function setStatus(text) {
  const next = text ?? "";
  detailMeta.textContent = next;
}

function requireDatabase() {
  if (db) return true;

  groupList.innerHTML = `<div class="empty-state"><h3>Falta configurar Firebase</h3><p>Edita el archivo firebase.js con las credenciales reales de tu proyecto para empezar a usar la aplicacion.</p></div>`;
  setStatus("Firebase no configurado");
  return false;
}

function resetGroupForm() {
  state.editingGroupId = null;
  groupForm.reset();
  document.querySelector("#group-id").value = "";
  groupFormTitle.textContent = "Nuevo grupo";
  groupCancelButton.hidden = true;
}

function resetObservationForm() {
  state.editingObservationId = null;
  observationForm.reset();
  document.querySelector("#observation-id").value = "";
  observationFormTitle.textContent = "Nueva observacion";
  observationCancelButton.hidden = true;
  document.querySelector("#observation-status").value = "Pendiente";
}

function showGroupDetail(group) {
  if (!group) {
    emptyDetail.hidden = false;
    groupDetail.hidden = true;
    detailTitle.textContent = "Selecciona un grupo";
    setStatus("");
    return;
  }

  emptyDetail.hidden = true;
  groupDetail.hidden = false;
  detailTitle.textContent = group.name;
  setStatus(`Ultima actualizacion del grupo: ${formatDate(group.updatedAt || group.createdAt)}`);
  summaryName.textContent = group.name;
  summaryCourse.textContent = group.course || "Sin curso asignado";
  summaryDescription.textContent = group.description || "Sin descripcion general.";
  summaryMembers.textContent = group.members || "Sin integrantes cargados.";
}

function renderGroups() {
  const search = normalizeText(groupSearch.value).toLowerCase();
  groupList.innerHTML = "";

  const filtered = state.groups.filter((group) => {
    const haystack = `${group.name} ${group.course}`.toLowerCase();
    return haystack.includes(search);
  });

  if (!filtered.length) {
    groupList.innerHTML = `<div class="empty-state"><h3>Sin resultados</h3><p>No hay grupos que coincidan con la busqueda actual.</p></div>`;
    return;
  }

  for (const group of filtered) {
    const fragment = groupTemplate.content.cloneNode(true);
    const card = fragment.querySelector(".group-card");
    const mainButton = fragment.querySelector(".group-card-main");
    const name = fragment.querySelector(".group-card-name");
    const course = fragment.querySelector(".group-card-course");
    const date = fragment.querySelector(".group-card-date");
    const count = fragment.querySelector(".group-card-count");
    const editButton = fragment.querySelector(".edit-group");
    const deleteButton = fragment.querySelector(".delete-group");

    name.textContent = group.name;
    course.textContent = group.course || "Sin curso";
    date.textContent = formatDate(group.updatedAt || group.createdAt);
    count.textContent = `${state.observationsByGroup.get(group.id)?.length || 0} observaciones`;

    if (group.id === state.selectedGroupId) {
      card.classList.add("is-active");
    }

    mainButton.addEventListener("click", () => selectGroup(group.id));
    editButton.addEventListener("click", () => loadGroupInForm(group.id));
    deleteButton.addEventListener("click", () => deleteGroup(group.id));

    groupList.appendChild(fragment);
  }
}

function renderObservations(groupId) {
  observationList.innerHTML = "";
  const observations = state.observationsByGroup.get(groupId) || [];

  if (!observations.length) {
    observationList.innerHTML = `<div class="empty-state"><h3>Todavia no hay observaciones</h3><p>Carga la primera observacion para empezar a registrar el seguimiento del grupo.</p></div>`;
    return;
  }

  for (const observation of observations) {
    const fragment = observationTemplate.content.cloneNode(true);
    const title = fragment.querySelector(".observation-title");
    const meta = fragment.querySelector(".observation-meta");
    const status = fragment.querySelector(".status-pill");
    const content = fragment.querySelector(".observation-content");
    const historyList = fragment.querySelector(".history-list");
    const editButton = fragment.querySelector(".edit-observation");
    const deleteButton = fragment.querySelector(".delete-observation");

    title.textContent = observation.title;
    meta.textContent = `${observation.author || "Sin autor"} - ${formatDate(observation.updatedAt || observation.createdAt)}`;
    status.textContent = observation.status || "Pendiente";
    content.textContent = observation.content;

    const historyEntries = observation.history || [];
    if (!historyEntries.length) {
      historyList.innerHTML = "<li>Sin cambios registrados.</li>";
    } else {
      historyEntries.forEach((entry) => {
        const item = document.createElement("li");
        item.textContent = `${formatDate(entry.changedAt)} - ${entry.action} - ${entry.summary}`;
        historyList.appendChild(item);
      });
    }

    editButton.addEventListener("click", () => loadObservationInForm(observation.id));
    deleteButton.addEventListener("click", () => deleteObservation(groupId, observation.id));

    observationList.appendChild(fragment);
  }
}

async function createHistoryEntry(groupId, observationId, payload) {
  if (!requireDatabase()) return;

  await addDoc(collection(db, "groups", groupId, "observations", observationId, "history"), {
    ...payload,
    changedAt: serverTimestamp()
  });
}

async function saveGroup(event) {
  event.preventDefault();
  if (!requireDatabase()) return;

  const id = document.querySelector("#group-id").value;
  const payload = {
    name: normalizeText(document.querySelector("#group-name").value),
    course: normalizeText(document.querySelector("#group-course").value),
    members: normalizeText(document.querySelector("#group-members").value),
    description: normalizeText(document.querySelector("#group-description").value),
    updatedAt: serverTimestamp()
  };

  if (!payload.name) {
    window.alert("El nombre del grupo es obligatorio.");
    return;
  }

  if (id) {
    await updateDoc(doc(db, "groups", id), payload);
  } else {
    await addDoc(collection(db, "groups"), {
      ...payload,
      createdAt: serverTimestamp()
    });
  }

  resetGroupForm();
}

async function saveObservation(event) {
  event.preventDefault();
  if (!requireDatabase()) return;

  if (!state.selectedGroupId) {
    window.alert("Selecciona un grupo antes de guardar una observacion.");
    return;
  }

  const observationId = document.querySelector("#observation-id").value;
  const title = normalizeText(document.querySelector("#observation-title").value);
  const author = normalizeText(document.querySelector("#observation-author").value);
  const status = document.querySelector("#observation-status").value;
  const content = normalizeText(document.querySelector("#observation-content").value);

  if (!title || !content) {
    window.alert("El titulo y la observacion son obligatorios.");
    return;
  }

  const observationRef = observationId
    ? doc(db, "groups", state.selectedGroupId, "observations", observationId)
    : null;

  const basePayload = {
    title,
    author,
    status,
    content,
    updatedAt: serverTimestamp()
  };

  if (observationRef) {
    const snapshot = await getDoc(observationRef);
    const previous = snapshot.data();

    await updateDoc(observationRef, basePayload);
    await createHistoryEntry(state.selectedGroupId, observationId, {
      action: "Edicion",
      summary: `Se actualizo la observacion "${title}"`,
      previousContent: previous?.content || "",
      nextContent: content
    });
  } else {
    const created = await addDoc(collection(db, "groups", state.selectedGroupId, "observations"), {
      ...basePayload,
      createdAt: serverTimestamp()
    });

    await createHistoryEntry(state.selectedGroupId, created.id, {
      action: "Creacion",
      summary: `Se creo la observacion "${title}"`,
      previousContent: "",
      nextContent: content
    });
  }

  await updateDoc(doc(db, "groups", state.selectedGroupId), {
    updatedAt: serverTimestamp()
  });

  resetObservationForm();
}

async function deleteGroup(groupId) {
  if (!requireDatabase()) return;

  const confirmed = window.confirm("Se eliminara el grupo. Las subcolecciones deben eliminarse manualmente desde Firebase si tienen datos.");
  if (!confirmed) return;

  await deleteDoc(doc(db, "groups", groupId));

  if (state.selectedGroupId === groupId) {
    state.selectedGroupId = null;
    showGroupDetail(null);
    resetObservationForm();
  }
}

async function deleteObservation(groupId, observationId) {
  if (!requireDatabase()) return;

  const confirmed = window.confirm("Se eliminara la observacion seleccionada.");
  if (!confirmed) return;

  await deleteDoc(doc(db, "groups", groupId, "observations", observationId));
  await updateDoc(doc(db, "groups", groupId), {
    updatedAt: serverTimestamp()
  });
}

function loadGroupInForm(groupId) {
  const group = state.groups.find((item) => item.id === groupId);
  if (!group) return;

  state.editingGroupId = groupId;
  document.querySelector("#group-id").value = group.id;
  document.querySelector("#group-name").value = group.name;
  document.querySelector("#group-course").value = group.course || "";
  document.querySelector("#group-members").value = group.members || "";
  document.querySelector("#group-description").value = group.description || "";
  groupFormTitle.textContent = "Editar grupo";
  groupCancelButton.hidden = false;
}

function loadObservationInForm(observationId) {
  const observations = state.observationsByGroup.get(state.selectedGroupId) || [];
  const observation = observations.find((item) => item.id === observationId);
  if (!observation) return;

  state.editingObservationId = observationId;
  document.querySelector("#observation-id").value = observation.id;
  document.querySelector("#observation-title").value = observation.title;
  document.querySelector("#observation-author").value = observation.author || "";
  document.querySelector("#observation-status").value = observation.status || "Pendiente";
  document.querySelector("#observation-content").value = observation.content;
  observationFormTitle.textContent = "Editar observacion";
  observationCancelButton.hidden = false;
}

function selectGroup(groupId) {
  state.selectedGroupId = groupId;
  const group = state.groups.find((item) => item.id === groupId);
  showGroupDetail(group);
  renderGroups();
  renderObservations(groupId);
  subscribeToObservations(groupId);
  resetObservationForm();
}

async function hydrateObservationHistory(groupId, observations) {
  if (!requireDatabase()) return [];

  const detailed = [];

  for (const observation of observations) {
    const historySnapshot = await getDocs(
      query(collection(db, "groups", groupId, "observations", observation.id, "history"), orderBy("changedAt", "desc"))
    );

    detailed.push({
      ...observation,
      history: historySnapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }))
    });
  }

  return detailed;
}

function subscribeToObservations(groupId) {
  if (!requireDatabase()) return;

  if (state.observationUnsubscribe) {
    state.observationUnsubscribe();
    state.observationUnsubscribe = null;
  }

  const observationsQuery = query(
    collection(db, "groups", groupId, "observations"),
    orderBy("updatedAt", "desc")
  );

  state.observationUnsubscribe = onSnapshot(observationsQuery, async (snapshot) => {
    const observations = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    state.observationsByGroup.set(groupId, await hydrateObservationHistory(groupId, observations));
    renderGroups();
    renderObservations(groupId);
  });
}

function subscribeToGroups() {
  if (!requireDatabase()) {
    showGroupDetail(null);
    return;
  }

  const groupsQuery = query(collection(db, "groups"), orderBy("updatedAt", "desc"));

  onSnapshot(groupsQuery, (snapshot) => {
    state.groups = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    renderGroups();

    if (!state.groups.length) {
      state.selectedGroupId = null;
      showGroupDetail(null);
      return;
    }

    if (!state.selectedGroupId) {
      selectGroup(state.groups[0].id);
      return;
    }

    const selected = state.groups.find((group) => group.id === state.selectedGroupId);
    showGroupDetail(selected || null);
    if (!selected) {
      selectGroup(state.groups[0].id);
    }
  });
}

groupForm.addEventListener("submit", saveGroup);
groupCancelButton.addEventListener("click", resetGroupForm);
groupSearch.addEventListener("input", renderGroups);

observationForm.addEventListener("submit", saveObservation);
observationCancelButton.addEventListener("click", resetObservationForm);

resetObservationForm();
resetGroupForm();
subscribeToGroups();
