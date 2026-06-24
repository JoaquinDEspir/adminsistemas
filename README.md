# Sistema de trazabilidad para facultad

Aplicacion web simple para una catedra que necesita:

- Registrar grupos de alumnos
- Editar nombre, curso, integrantes y descripcion del grupo
- Cargar observaciones por grupo
- Ver historial de cambios de cada observacion
- Guardar todo en Firebase Firestore

## Estructura

- `index.html`: interfaz principal
- `styles.css`: estilos
- `app.js`: logica de grupos, observaciones e historial
- `firebase.js`: configuracion editable
- `firebase.example.js`: copia de referencia

## Como conectarlo a Firebase

1. Crea un proyecto en Firebase.
2. Activa Firestore Database en modo produccion o prueba.
3. Edita `firebase.js`.
4. Reemplaza los valores por la configuracion real de tu proyecto.
5. Configura reglas de Firestore.

## Modelo de datos sugerido

### Coleccion `groups`

```json
{
  "name": "Grupo 1",
  "course": "Comision 3T1",
  "members": "Ana, Luis, Marta",
  "description": "Sistema de inventario",
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

### Subcoleccion `groups/{groupId}/observations`

```json
{
  "title": "Entrega 1",
  "author": "Profesor",
  "status": "Pendiente",
  "content": "Falta corregir el diagrama de arquitectura.",
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

### Subcoleccion `groups/{groupId}/observations/{observationId}/history`

```json
{
  "action": "Edicion",
  "summary": "Se actualizo la observacion",
  "previousContent": "Texto anterior",
  "nextContent": "Texto nuevo",
  "changedAt": "timestamp"
}
```

## Reglas de Firestore de ejemplo

```txt
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /groups/{groupId} {
      allow read, write: if true;

      match /observations/{observationId} {
        allow read, write: if true;

        match /history/{historyId} {
          allow read, write: if true;
        }
      }
    }
  }
}
```

## Como ejecutarlo

Por ser una app con modulos ES, conviene levantar un servidor local simple. Por ejemplo:

```bash
npx serve .
```

Luego abre la URL local en el navegador.

## Nota importante

Firestore no elimina automaticamente subcolecciones cuando borras un documento padre. Si eliminas grupos con observaciones, puede quedar informacion huerfana hasta borrarla desde una funcion backend o desde la consola de Firebase.
