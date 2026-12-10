import type { Metadata } from "next";
import {
  CONTACTO_EMAIL,
  ORGANISMO,
  ORGANISMO_DOMICILIO,
  ORGANISMO_JURISDICCION,
  PRIVACIDAD_ACTUALIZADA,
} from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Política de privacidad · AlMinisterio",
  description: `Qué hace el ${ORGANISMO} con los mensajes y comentarios que recibe en sus redes sociales.`,
};

const h2 = "mt-8 scroll-mt-6 text-base font-semibold text-[var(--foreground)]";
const p = "mt-2 text-pretty";
const list = "mt-2 list-disc space-y-1.5 pl-5 marker:text-[var(--muted)]";
const strong = "font-semibold text-[var(--foreground)]";
const link = "rounded-sm font-medium text-[var(--accent-text)] underline underline-offset-2 break-all";

function Correo() {
  return (
    <a href={`mailto:${CONTACTO_EMAIL}`} className={link}>
      {CONTACTO_EMAIL}
    </a>
  );
}

export default function PrivacidadPage() {
  return (
    <article className="mx-auto w-full max-w-4xl px-4 pt-8 sm:px-6 sm:pt-12">
      <div className="max-w-[70ch] text-[15px] leading-relaxed text-[var(--muted)]">
        <h1 className="text-xl font-semibold leading-snug text-[var(--foreground)]">
          Política de privacidad
        </h1>
        <p className="mt-1">Atención por mensajes y comentarios en redes sociales</p>
        <p className="mt-1 text-[13px]">Última actualización: {PRIVACIDAD_ACTUALIZADA}</p>

        <h2 className={h2}>Quién es responsable</h2>
        <p className={p}>
          {ORGANISMO}, {ORGANISMO_JURISDICCION}. Domicilio: {ORGANISMO_DOMICILIO}. Para cualquier
          consulta sobre tus datos, escribinos a <Correo />.
        </p>

        <h2 className={h2}>Qué cubre</h2>
        <p className={p}>
          Esta política explica qué hacemos con tus datos cuando nos escribís por mensaje privado o
          comentás una publicación en las cuentas oficiales de Instagram y Facebook del Ministerio y
          de sus áreas. Para atender esos mensajes y comentarios usamos AlMinisterio, un sistema
          interno del Ministerio que se conecta a esas cuentas a través de los servicios oficiales
          de Meta.
        </p>

        <h2 className={h2}>Qué datos usamos</h2>
        <ul className={list}>
          <li>
            Tu nombre de perfil o usuario, y el identificador que Instagram o Facebook le asigna a
            tu cuenta para nuestra página.
          </li>
          <li>
            El texto de los mensajes y comentarios que nos dejás y de lo que te respondemos, con
            fecha y hora.
          </li>
          <li>
            Si mandás una foto, un audio o un archivo, anotamos que llegó un adjunto y lo vemos
            desde el enlace que da Meta. No lo copiamos a nuestro sistema.
          </li>
        </ul>
        <p className={p}>
          No te pedimos datos sensibles, como los de salud. Si los incluís en tu mensaje, los usamos
          únicamente para responder esa consulta.
        </p>

        <h2 className={h2}>Para qué los usamos</h2>
        <p className={p}>
          Solo para responder tus consultas, dar seguimiento a tu pedido y moderar los comentarios
          de nuestras publicaciones. No vendemos tus datos ni los usamos para publicidad. Solo
          respondemos conversaciones que empezaste vos.
        </p>
        <p className={p}>
          Escribirnos es voluntario. Si no nos das los datos que hacen falta para entender tu
          consulta, puede que no podamos responderla.
        </p>

        <h2 className={h2}>Quién los ve</h2>
        <ul className={list}>
          <li>El equipo de comunicación y redes del Ministerio, que es quien lee y responde.</li>
          <li>
            El área del Ministerio a la que corresponde tu consulta: para poder responderte, el
            equipo le pasa el texto de tu consulta al personal de esa área.
          </li>
        </ul>
        <p className={p}>
          Todas las respuestas las escribe y las envía una persona. No hay respuestas automáticas.
        </p>

        <h2 className={h2}>Con quién compartimos datos</h2>
        <ul className={list}>
          <li>
            <span className={strong}>Meta.</span> Instagram, Facebook y Messenger son servicios de
            Meta, así que los mensajes y comentarios también pasan por sus servidores según sus
            propias políticas de privacidad.
          </li>
          <li>
            <span className={strong}>Inteligencia artificial (DeepSeek).</span> El texto de una
            consulta o de una respuesta, y las capturas de pantalla de una conversación que carga el
            equipo, pueden enviarse a DeepSeek, un servicio externo de inteligencia artificial, para
            leerlas y corregir la ortografía y la redacción.
          </li>
          <li>
            <span className={strong}>Alojamiento.</span> El sistema y su base de datos funcionan en
            proveedores de servicios en la nube.
          </li>
        </ul>
        <p className={p}>
          Estos proveedores pueden procesar los datos fuera de Argentina. No compartimos tus datos
          con nadie más, salvo que una ley o una autoridad competente lo exija.
        </p>

        <h2 className={h2}>Dónde se guardan y por cuánto tiempo</h2>
        <p className={p}>
          Los mensajes y comentarios se guardan en la base de datos de AlMinisterio, con acceso
          restringido al personal autorizado. Se conservan mientras sean necesarios para la gestión
          del Ministerio o hasta que pidas su borrado. Esto no borra los mensajes de tus
          aplicaciones de Instagram o Facebook, donde la conversación queda como en cualquier chat.
        </p>

        <h2 className={h2}>Tus derechos</h2>
        <p className={p}>
          Podés pedirnos en cualquier momento ver, corregir o borrar tus datos, escribiendo a{" "}
          <Correo />. Respondemos los pedidos de acceso dentro de los 10 días corridos, y los de
          corrección o borrado dentro de los 5 días hábiles.
        </p>
        <p className={p}>
          El titular de los datos personales tiene la facultad de ejercer el derecho de acceso a
          los mismos en forma gratuita a intervalos no inferiores a seis meses, salvo que se
          acredite un interés legítimo al efecto conforme lo establecido en el artículo 14, inciso
          3 de la Ley N° 25.326.
        </p>
        <p className={p}>
          La AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la
          Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan
          quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en
          materia de protección de datos personales.
        </p>

        <h2 id="borrar-datos" className={h2}>
          Cómo pedir que borremos tus datos
        </h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:font-medium marker:text-[var(--foreground)]">
          <li>
            Escribinos a <Correo /> o en el mismo chat de Instagram o Facebook, con el pedido
            «Borrar mis datos».
          </li>
          <li>Si nos escribís desde otro lado, decinos a qué cuenta le hablaste y tu usuario.</li>
          <li>
            Borramos la conversación y los datos asociados de nuestro sistema dentro de los 5 días
            hábiles y te avisamos por el mismo medio.
          </li>
        </ol>

        <h2 className={h2}>Cambios</h2>
        <p className={p}>Si cambiamos esta política, actualizamos la fecha de arriba.</p>
      </div>
    </article>
  );
}
