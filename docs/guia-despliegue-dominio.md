# Despliegue del MVP con dominio propio

## Decisión recomendada

Para la versión actual se recomienda **Railway, una sola réplica y un volumen
persistente**. La aplicación no es un sitio estático: usa Route Handlers, escribe
sesiones y métricas, y persiste todo en un archivo SQLite mediante `node:sqlite`.

Vercel no es el destino adecuado mientras se conserve SQLite local. Sus funciones
usan almacenamiento efímero para las escrituras y no garantizan que dos
invocaciones lean el mismo archivo. Vercel pasa a ser una buena opción cuando la
persistencia se migre a PostgreSQL u otra base administrada.

Referencias oficiales:

- [Opciones de despliegue de Next.js](https://nextjs.org/docs/app/getting-started/deploying)
- [Volúmenes de Railway](https://docs.railway.com/volumes)
- [Dominios personalizados de Railway](https://docs.railway.com/networking/domains/working-with-domains)
- [Copias de seguridad de volúmenes](https://docs.railway.com/volumes/backups)
- [Planes y consumo de Railway](https://docs.railway.com/pricing/plans)

## Antes de publicar

1. Versionar el estado real del MVP. En particular deben quedar incluidos
   `src/data/definitive-catalog.generated.ts`, las imágenes locales utilizadas y
   las rutas API nuevas. No desplegar desde un commit anterior.
2. No versionar `.env.local`, el archivo SQLite, exportaciones ni claves.
3. Crear una base de producción nueva. La base académica local no debe copiarse al
   servidor público.
4. Mantener `DIRECTPHONE_LLM_MODE=off`: el Ollama de `127.0.0.1` del computador
   local no existe dentro del contenedor remoto.
5. Decidir antes de abrir el sitio si `/piloto` será público. Sus códigos y
   endpoints están diseñados para una prueba controlada, no para tráfico abierto.
   Si el piloto sigue activo, debe añadirse una barrera de acceso o publicarse en
   un entorno separado.
6. Usar una clave administrativa aleatoria y larga. `/admin` no debe enlazarse
   como una sección pública de negocio.

El comando `npm run catalog:check` conserva dos niveles de validación:

- en el equipo de trabajo, si encuentra el XLSX fuente, compara el módulo generado
  byte por byte con ese libro;
- en un clon limpio de despliegue, donde el XLSX privado no está presente, valida
  la estructura, SHA declarado, cantidades, precios y trazabilidad del snapshot
  generado que sí debe estar versionado.

## Crear el servicio en Railway

1. Subir el commit de despliegue al repositorio remoto.
2. En Railway, crear un proyecto con **Deploy from GitHub repo** y elegir este
   repositorio.
3. Mantener una sola réplica. SQLite sobre un volumen no debe escalarse
   horizontalmente.
4. Añadir un volumen y montarlo exactamente en `/app/data`.
5. Configurar las variables del servicio:

   ```dotenv
   DIRECTPHONE_DB_PATH=/app/data/directphone-co.sqlite3
   DIRECTPHONE_ADMIN_KEY=<secreto-aleatorio-largo>
   DIRECTPHONE_LLM_MODE=off
   NEXT_PUBLIC_WHATSAPP_NUMBER=57XXXXXXXXXX
   ```

6. Usar `npm run build` como build command y `npm start` como start command si la
   detección automática no los toma de `package.json`.
7. Esperar el dominio temporal `*.up.railway.app`, abrirlo y recorrer inicio,
   catálogo, una ficha, la guía, una simulación y el reporte administrativo.
8. Confirmar que una nueva visita y una simulación siguen visibles después de un
   redeploy. Esto verifica que `DIRECTPHONE_DB_PATH` apunta al volumen y no al
   filesystem efímero del contenedor.

## Conectar el dominio

Se recomienda publicar primero en `www.tudominio.co`:

1. Railway → servicio → **Settings** → **Public Networking** → **Custom Domain**.
2. Escribir `www.tudominio.co`.
3. Copiar en el proveedor DNS exactamente el CNAME y cualquier TXT de validación
   que Railway muestre. No inventar valores ni reutilizar los de otro proyecto.
4. Para `tudominio.co` sin `www`, usar ALIAS/ANAME o CNAME flattening si el
   proveedor lo soporta; de lo contrario, configurar una redirección permanente a
   `https://www.tudominio.co`.
5. Esperar la validación DNS. Railway emite y renueva el certificado HTTPS de
   forma automática cuando los registros son correctos.

## Operación mínima

- Activar backups del volumen y comprobar periódicamente una restauración.
- Configurar alertas y límite de gasto en Railway.
- Conservar una sola instancia mientras se use SQLite.
- Revisar `/admin` después de cada despliegue: visitantes, aperturas del CTA,
  simulaciones y tasa de conversión deben continuar acumulándose.
- Las métricas representan navegadores anónimos estimados. Cambiar de dispositivo,
  usar otro navegador o borrar los datos del sitio genera un visitante nuevo.

## Evolución recomendada

Cuando el MVP necesite varias réplicas, mayor concurrencia o despliegue serverless,
migrar las tablas a PostgreSQL administrado. Después de esa migración se puede
reevaluar Vercel, Railway sin volumen u otra plataforma compatible con Next.js.
