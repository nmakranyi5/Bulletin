// The privacy policy and terms of service, in both languages the app speaks. Plain data so the
// page can render it and so it is easy to edit without touching any layout.
//
// IMPORTANT: this is a good-faith plain-language draft written from what the app actually does.
// Have a lawyer read it before launch, and update LEGAL_UPDATED whenever it changes.

import type { Language } from './i18n/core';
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY } from './support';

export const LEGAL_UPDATED = '2026-12-10';

export type LegalSection = {
  title: string;
  // Paragraphs, then an optional bulleted list.
  body?: string[];
  bullets?: string[];
};

export type LegalDoc = {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

const email = SUPPORT_EMAIL;
const phone = SUPPORT_PHONE_DISPLAY;

const privacyEn: LegalDoc = {
  title: 'Privacy Policy',
  updated: 'Last updated December 10, 2026',
  intro:
    'bulletin. helps people in the skilled trades (HVAC, plumbing and electrical) find work and helps employers find them, through real conversations. This policy explains what we collect, why, and what we do with it. The short version: we collect only what the app needs to work, we never sell your data, and you can delete your account and your data any time.',
  sections: [
    {
      title: 'We do not sell your data',
      body: [
        'We do not sell your personal information. We do not rent it, trade it, or share it with advertisers or data brokers. There are no ads in bulletin., and we do not build advertising profiles of you.',
        'We also do not use AI to rank, screen or decide who sees whom. People decide.',
      ],
    },
    {
      title: 'What we collect',
      body: ['What we hold depends on how you use the app.'],
      bullets: [
        'Account: your email address and password (stored securely by our sign-in provider), and whether you are looking for work or hiring.',
        'Profile (job seekers): your name, username, optional photo, trades, ZIP code and city, an approximate map position of that area, certifications and license levels you say you hold, travel distance, construction experience, whether you have a clean driving record and how long you have been licensed, whether you can lift 50 lb or more, years of experience, availability, schedules you would take, a short description, and how quickly you reply. Older profiles may also include a PDF resume.',
        'Profile (employers): your name, username, optional photo, company name, your title, company size, type of work, year founded, service area, whether you are licensed and insured, a description, and the jobs you post (title, pay, location, schedule, requirements).',
        'Your activity: interests you send and receive, who you decline and why, your messages, and your reply-time record. Reply times are used to show whether people answer on time.',
        'Verification: if you choose to get verified, a photo or PDF of your certification, license or insurance, plus a license number and state for contractor licenses, and your phone number if you verify it. Files are visible only to our reviewers and are deleted once a decision is made. Other people see a badge, never your documents or numbers.',
        'Employer application: to open an employer account you give your name and company name, an optional mobile number (confirmed with a text code), the trades you hire for, your contractor license number (or, if you have none, a short description of your business), ZIP code, an optional website, and a photo or PDF of your certificate of insurance with its expiration date. We also keep a record of when you agreed to the Terms and Privacy Policy and to receive account texts. Our reviewers see this to decide whether to approve you. The certificate is kept in private storage that only you and our reviewers can open. Other people never see your number, documents or license details.',
        'Feedback: if you send feedback from the app, we keep your message, its type, your name and username, and your email address only if you tick the box allowing us to reply. If you delete your account, your feedback is deleted too.',
        'Reports and blocks: if you report someone, we keep the report (the reason, anything you add, the names of both people, the date and, if you report from a chat, that chat’s recent messages). A block is simply a list of the people you chose to block. We never tell the other person you blocked or reported them.',
        'Guests: if you try the app without an account, we create an anonymous guest session so you can browse. It has no name or email.',
        'Technical data: basic logs your device and our hosting providers produce, such as IP address and device type, used to keep the service working and secure.',
      ],
    },
    {
      title: 'What we do not collect',
      body: [
        'We do not ask for your street address, Social Security number, date of birth, or financial information. We do not track your location in the background. If you use the map to drop a pin, the app asks permission first and uses your location only for that.',
      ],
    },
    {
      title: 'How we use it',
      bullets: [
        'To run the app: sign you in, show your profile and jobs to the right people, and let people message each other.',
        'To keep replies honest: to set and show reply times so people who go quiet are visible.',
        'To keep people safe: to verify licenses, prevent abuse and fraud, and respond to reports.',
        'To contact you about your account, such as confirmation emails and security notices, and to answer support requests.',
        'To improve the app, using what we learn from how the features are used.',
      ],
    },
    {
      title: 'Who can see what',
      bullets: [
        'Employers browsing the app can see a job seeker’s profile details: name, username, photo, trades, city, certifications you listed, travel distance, availability and the other fields above. They do not see your email address or phone number.',
        'Job seekers browsing the app can see an employer’s company profile and open jobs. They do not see the employer’s email address or phone number.',
        'Your messages are visible only to you and the person you are chatting with.',
        'Guests see real profiles blurred and cut down to a first name and last initial until they create an account.',
        'A verification badge shows that something was verified. It does not show your documents.',
        'Reports you send are seen only by our reviewers, not by the person you reported.',
      ],
    },
    {
      title: 'Who we share it with',
      body: [
        'We use a small number of service providers to run bulletin. They handle data only to provide their service to us, not for their own purposes.',
      ],
      bullets: [
        'Supabase: our database, sign-in, file storage and hosting of your data.',
        'A text-message provider, through our sign-in service, if you choose to verify your phone number.',
        'OpenStreetMap services: when you enter a ZIP code or city, or use the map, the place you enter (and, for the map, your map position and IP address) is sent to OpenStreetMap to look it up and draw the map. The map library is loaded from a public content network.',
        'An email service provider, which delivers emails such as password resets, alert emails about your activity (new interests, matches and messages, if you verify your email and keep alerts on) and safety alerts to our team (for example, that a report was sent, with its reason and the note the reporter wrote).',
        'Cloudflare Turnstile, a bot check when you sign up, sign in or reset a password. It sees your IP address and basic browser details to tell people from automated scripts.',
        'Sentry, an error-reporting service. If the app crashes or hits an unexpected error, a technical report (the error, the device and browser type, and the page path, without search terms or message contents) is sent so we can fix it.',
        'Our website host, which serves the web version at bulletinjobs.co.',
        'Apple and Google, if you install the app from their stores, under their own terms and privacy policies.',
      ],
    },
    {
      title: 'Legal reasons',
      body: [
        'We may disclose information if the law requires it, to respond to valid legal requests, or to protect the safety of our users and the service. If bulletin. were ever sold or merged, your information would stay under this policy unless you were told otherwise first and given a choice.',
      ],
    },
    {
      title: 'How long we keep it',
      body: [
        'We keep your information while your account exists. Verification files are deleted once a decision is made. When you delete your account, we delete your profile, jobs, interests, messages, photo and resume, and your sign-in account. Some information may remain briefly in backups before it is overwritten, and we may keep limited records where the law requires or to prevent fraud and abuse. Reports are kept as long as we need them to keep people safe, even after an account is deleted, and are seen only by our reviewers. Guest sessions that are not used are cleared periodically.',
      ],
    },
    {
      title: 'Your choices and rights',
      bullets: [
        'See and edit your information any time in Profile.',
        'Delete your account and data in Profile > Settings > Delete account.',
        'Ask for a copy of your data, or ask us to correct or delete it, by emailing ' +
          email +
          '.',
        'Depending on where you live (for example California), you may have additional rights to know, delete, correct and opt out of the sale or sharing of your information. We do not sell or share it for advertising, and we honor these requests. We will not treat you differently for using them.',
      ],
    },
    {
      title: 'Security',
      body: [
        'Your data is protected in transit with encryption, and our database limits who can read what. Verification files are kept in a private area. No service is perfectly secure, so please use a strong, unique password and tell us right away if you think your account was accessed by someone else.',
      ],
    },
    {
      title: 'Children',
      body: [
        'bulletin. is for people who are 18 or older. We do not knowingly collect information from anyone under 18. If you believe a child has an account, contact us and we will remove it.',
      ],
    },
    {
      title: 'Changes to this policy',
      body: [
        'If we change this policy in a way that matters, we will update the date above and tell you in the app or by email before the change takes effect.',
      ],
    },
    {
      title: 'Contact us',
      body: [
        'Questions, requests or concerns about your privacy: ' +
          email +
          ' or call or text ' +
          phone,
      ],
    },
  ],
};

const privacyEs: LegalDoc = {
  title: 'Política de privacidad',
  updated: 'Última actualización: 10 de diciembre de 2026',
  intro:
    'bulletin. ayuda a las personas de los oficios (HVAC, plomería y electricidad) a encontrar trabajo, y ayuda a las empresas a encontrarlas, mediante conversaciones reales. Esta política explica qué datos recopilamos, por qué y qué hacemos con ellos. En resumen: solo recopilamos lo que la app necesita para funcionar, nunca vendemos tus datos y puedes eliminar tu cuenta y tus datos cuando quieras.',
  sections: [
    {
      title: 'No vendemos tus datos',
      body: [
        'No vendemos tu información personal. No la alquilamos, no la intercambiamos y no la compartimos con anunciantes ni con corredores de datos. En bulletin. no hay anuncios y no creamos perfiles publicitarios tuyos.',
        'Tampoco usamos IA para clasificar, filtrar o decidir quién ve a quién. Deciden las personas.',
      ],
    },
    {
      title: 'Qué recopilamos',
      body: ['Lo que guardamos depende de cómo uses la app.'],
      bullets: [
        'Cuenta: tu correo electrónico y tu contraseña (guardada de forma segura por nuestro proveedor de inicio de sesión) y si buscas trabajo o contratas.',
        'Perfil (quien busca trabajo): tu nombre, nombre de usuario, foto opcional, oficios, código postal y ciudad, una posición aproximada en el mapa de esa zona, las certificaciones y niveles de licencia que dices tener, distancia que viajarías, experiencia en construcción, si tienes un historial de manejo limpio y cuántos años llevas con licencia, si puedes levantar 50 lb o más, años de experiencia, disponibilidad, horarios que aceptarías, una descripción breve y qué tan rápido respondes. Los perfiles antiguos también pueden incluir un currículum en PDF.',
        'Perfil (empresas): tu nombre, nombre de usuario, foto opcional, nombre de la empresa, tu puesto, tamaño de la empresa, tipo de trabajo, año de fundación, zona de servicio, si tienes licencia y seguro, una descripción y los empleos que publicas (título, pago, ubicación, horario, requisitos).',
        'Tu actividad: los intereses que envías y recibes, a quién rechazas y por qué, tus mensajes y tu historial de tiempos de respuesta. Los tiempos de respuesta se usan para mostrar si las personas contestan a tiempo.',
        'Verificación: si decides verificarte, una foto o PDF de tu certificación, licencia o seguro, además del número y estado de licencia para licencias de contratista, y tu número de teléfono si lo verificas. Los archivos solo los ven nuestros revisores y se eliminan cuando se toma una decisión. Los demás ven una insignia, nunca tus documentos ni números.',
        'Solicitud de empleador: para abrir una cuenta de empleador das tu nombre, el nombre de tu empresa, un número de celular opcional (confirmado con un código de texto), los oficios para los que contratas, el número de tu licencia de contratista (o, si no tienes, una breve descripción de tu negocio), código postal, un sitio web opcional, y una foto o PDF de tu certificado de seguro con su fecha de vencimiento. También guardamos un registro de cuándo aceptaste los Términos y la Política de privacidad y recibir mensajes de texto de la cuenta. Nuestros revisores lo ven para decidir si te aprueban. El certificado se guarda en un almacenamiento privado que solo tú y nuestros revisores pueden abrir. Las demás personas nunca ven tu número, documentos ni datos de licencia.',
        'Comentarios: si envías comentarios desde la app, guardamos tu mensaje, su tipo, tu nombre y nombre de usuario, y tu correo solo si marcas la casilla que nos permite responderte. Si eliminas tu cuenta, tus comentarios también se eliminan.',
        'Reportes y bloqueos: si reportas a alguien, guardamos el reporte (el motivo, lo que agregues, los nombres de ambas personas, la fecha y, si lo haces desde un chat, los mensajes recientes de ese chat). Un bloqueo es solo una lista de las personas que decidiste bloquear. Nunca le avisamos a la otra persona que la bloqueaste o reportaste.',
        'Invitados: si pruebas la app sin cuenta, creamos una sesión anónima de invitado para que puedas explorar. No tiene nombre ni correo.',
        'Datos técnicos: registros básicos que generan tu dispositivo y nuestros proveedores de alojamiento, como la dirección IP y el tipo de dispositivo, que se usan para mantener el servicio funcionando y seguro.',
      ],
    },
    {
      title: 'Lo que no recopilamos',
      body: [
        'No pedimos tu domicilio, número de Seguro Social, fecha de nacimiento ni información financiera. No rastreamos tu ubicación en segundo plano. Si usas el mapa para colocar un punto, la app te pide permiso primero y usa tu ubicación solo para eso.',
      ],
    },
    {
      title: 'Cómo la usamos',
      bullets: [
        'Para que la app funcione: iniciar tu sesión, mostrar tu perfil y los empleos a las personas correctas y permitir que se escriban mensajes.',
        'Para mantener las respuestas honestas: fijar y mostrar los tiempos de respuesta para que se note quién deja de contestar.',
        'Para mantener la seguridad: verificar licencias, prevenir abusos y fraudes y atender reportes.',
        'Para contactarte sobre tu cuenta, como correos de confirmación y avisos de seguridad, y para responder a tus solicitudes de soporte.',
        'Para mejorar la app con lo que aprendemos de cómo se usan las funciones.',
      ],
    },
    {
      title: 'Quién puede ver qué',
      bullets: [
        'Las empresas que exploran la app pueden ver los datos del perfil de quien busca trabajo: nombre, nombre de usuario, foto, oficios, ciudad, certificaciones que indicaste, distancia de viaje, disponibilidad y los demás campos de arriba. No ven tu correo ni tu teléfono.',
        'Quienes buscan trabajo pueden ver el perfil de la empresa y sus empleos abiertos. No ven el correo ni el teléfono de la empresa.',
        'Tus mensajes solo los ven tú y la persona con quien chateas.',
        'Los invitados ven los perfiles reales borrosos y reducidos a un nombre y la inicial del apellido hasta que crean una cuenta.',
        'Una insignia de verificación muestra que algo fue verificado. No muestra tus documentos.',
        'Los reportes que envías solo los ven nuestros revisores, no la persona que reportaste.',
      ],
    },
    {
      title: 'Con quién la compartimos',
      body: [
        'Usamos pocos proveedores de servicios para operar bulletin. Manejan los datos solo para prestarnos su servicio, no para sus propios fines.',
      ],
      bullets: [
        'Supabase: nuestra base de datos, inicio de sesión, almacenamiento de archivos y alojamiento de tus datos.',
        'Un proveedor de mensajes de texto, a través de nuestro servicio de inicio de sesión, si decides verificar tu teléfono.',
        'Servicios de OpenStreetMap: cuando escribes un código postal o una ciudad, o usas el mapa, el lugar que indicas (y, en el mapa, tu posición y tu dirección IP) se envía a OpenStreetMap para buscarlo y dibujar el mapa. La biblioteca del mapa se carga desde una red pública de contenido.',
        'Un proveedor de correo electrónico, que entrega mensajes como el restablecimiento de contraseña, correos de alerta sobre tu actividad (nuevos intereses, coincidencias y mensajes, si verificas tu correo y dejas las alertas activadas) y alertas de seguridad a nuestro equipo (por ejemplo, que se envió un reporte, con su motivo y la nota de quien reportó).',
        'Cloudflare Turnstile, una verificación contra robots cuando te registras, inicias sesión o restableces tu contraseña. Ve tu dirección IP y datos básicos del navegador para distinguir a las personas de los programas automáticos.',
        'Sentry, un servicio de reporte de errores. Si la app falla o tiene un error inesperado, se envía un informe técnico (el error, el tipo de dispositivo y navegador, y la ruta de la página, sin términos de búsqueda ni el contenido de los mensajes) para que podamos arreglarlo.',
        'Nuestro proveedor del sitio web, que sirve la versión web en bulletinjobs.co.',
        'Apple y Google, si instalas la app desde sus tiendas, bajo sus propios términos y políticas de privacidad.',
      ],
    },
    {
      title: 'Razones legales',
      body: [
        'Podemos divulgar información si la ley lo exige, para responder a solicitudes legales válidas o para proteger la seguridad de los usuarios y del servicio. Si bulletin. se vendiera o se fusionara, tu información seguiría bajo esta política, salvo que antes se te avise y se te dé a elegir.',
      ],
    },
    {
      title: 'Cuánto tiempo la conservamos',
      body: [
        'Conservamos tu información mientras exista tu cuenta. Los archivos de verificación se eliminan cuando se toma una decisión. Cuando eliminas tu cuenta, borramos tu perfil, empleos, intereses, mensajes, foto y currículum, y tu cuenta de acceso. Alguna información puede permanecer un tiempo breve en copias de seguridad hasta que se sobrescriban, y podemos conservar registros limitados cuando la ley lo exija o para prevenir fraudes y abusos. Los reportes se conservan el tiempo que los necesitemos para mantener seguras a las personas, incluso después de eliminar una cuenta, y solo los ven nuestros revisores. Las sesiones de invitado sin uso se limpian periódicamente.',
      ],
    },
    {
      title: 'Tus opciones y derechos',
      bullets: [
        'Ver y editar tu información en cualquier momento en Perfil.',
        'Eliminar tu cuenta y tus datos en Perfil > Ajustes > Eliminar cuenta.',
        'Pedir una copia de tus datos, o pedirnos que los corrijamos o eliminemos, escribiendo a ' +
          email +
          '.',
        'Según dónde vivas (por ejemplo, California), puedes tener derechos adicionales para saber, eliminar, corregir y optar por no participar en la venta o el uso compartido de tu información. No la vendemos ni la compartimos con fines publicitarios, y atendemos estas solicitudes. No te trataremos de forma distinta por ejercerlos.',
      ],
    },
    {
      title: 'Seguridad',
      body: [
        'Tus datos se protegen con cifrado en tránsito y nuestra base de datos limita quién puede leer qué. Los archivos de verificación se guardan en un área privada. Ningún servicio es perfectamente seguro, así que usa una contraseña fuerte y única y avísanos de inmediato si crees que alguien más accedió a tu cuenta.',
      ],
    },
    {
      title: 'Menores de edad',
      body: [
        'bulletin. es para personas de 18 años o más. No recopilamos a sabiendas información de menores de 18. Si crees que un menor tiene una cuenta, contáctanos y la eliminaremos.',
      ],
    },
    {
      title: 'Cambios a esta política',
      body: [
        'Si cambiamos esta política de forma importante, actualizaremos la fecha de arriba y te avisaremos en la app o por correo antes de que el cambio entre en vigor.',
      ],
    },
    {
      title: 'Contáctanos',
      body: [
        'Preguntas, solicitudes o inquietudes sobre tu privacidad: ' +
          email +
          ' o llama o envía un mensaje al ' +
          phone,
      ],
    },
  ],
};

const termsEn: LegalDoc = {
  title: 'Terms of Service',
  updated: 'Last updated December 10, 2026',
  intro:
    'These terms are the agreement between you and bulletin. when you use the app and website. By creating an account or using bulletin., you agree to them and to our Privacy Policy. If you do not agree, please do not use the service.',
  sections: [
    {
      title: 'What bulletin. is',
      body: [
        'bulletin. is a place where job seekers in the skilled trades and employers can find each other and talk. We are a platform. We do not employ job seekers, we are not a party to any job or contract between users, and we do not guarantee any job, hire, candidate, pay or outcome.',
      ],
    },
    {
      title: 'Who can use it',
      bullets: [
        'You must be at least 18 years old and able to enter a binding agreement.',
        'You must give accurate information and keep it up to date.',
        'You may have one account. Keep your password private. You are responsible for what happens under your account.',
        'Employers must be authorized to hire for the business they represent.',
      ],
    },
    {
      title: 'Employer accounts',
      body: [
        'New employer accounts are reviewed before they can post jobs, send interests or message people. Until you are approved you can look around but not take part. We aim to review within one business day, but we do not promise a time.',
        'We may approve, ask for more information, or decline an application, and we may take down an employer’s jobs or limit an account later if the information turns out to be wrong or the rules are broken. Keep your license and insurance current: we may ask you to send a new certificate when it expires.',
        'If you ask for a text code, you agree to receive account texts from us, such as that code. Message and data rates may apply.',
      ],
    },
    {
      title: 'Guests',
      body: [
        'You can look around as a guest without an account. Guests see real profiles blurred and cannot send interests or messages. Creating an account unlocks the full app.',
      ],
    },
    {
      title: 'Be honest',
      bullets: [
        'Only say you hold a certification, license, insurance or experience if you do. Do not upload documents that are not yours or that have been altered.',
        'A verification badge means our reviewers saw documents that appeared valid at the time. It is not a guarantee, endorsement or background check, and employers should do their own checks before hiring.',
        'Job posts must be real, current, and accurate about pay, schedule and requirements. Close or remove posts that are filled.',
      ],
    },
    {
      title: 'Reply on time',
      body: [
        'bulletin. is built around answering people. Each conversation has a reply time. Replying late, or not replying, is recorded and can be seen by others and may affect your rating. Please set a reply time you can keep.',
      ],
    },
    {
      title: 'Respect each other',
      body: ['You agree not to:'],
      bullets: [
        'Harass, threaten, discriminate against or abuse anyone, or send hateful, sexual or violent content.',
        'Discriminate in hiring based on race, color, religion, sex, national origin, age, disability or any other protected characteristic. Employers are responsible for following all hiring laws.',
        'Post false, misleading, scam or spam content, or ask anyone for money, deposits or payment to be considered for a job.',
        'Collect other people’s information for any purpose other than hiring or finding work on bulletin., or share it outside the app.',
        'Use bots, scrapers or automation, interfere with the service, or try to break or get around its security.',
        'Use bulletin. for anything illegal, or impersonate any person or company.',
      ],
    },
    {
      title: 'Your content',
      body: [
        'You own what you post (your profile, photos, jobs and messages). You give bulletin. permission to store, display and deliver it so the service can work, for example showing your profile to employers or your message to the person you wrote to. This permission ends when you delete the content or your account, except for content others have already received in a conversation.',
      ],
    },
    {
      title: 'Reports and removal',
      body: [
        'If someone breaks these terms or makes you feel unsafe, tap the flag on their chat or profile to report or block them. A block is private: they are not told, and neither of you will see the other again. A report goes to our reviewers, and also blocks that person. You can also email ' +
          email +
          '.',
        'We review reports, but we cannot promise a particular outcome or response time. We may remove content, limit features or suspend or close accounts that break these terms or put others at risk, with or without notice. You can stop using bulletin. and delete your account at any time in Profile > Settings.',
      ],
    },
    {
      title: 'Meeting people and working together',
      body: [
        'Use good judgment when you meet or work for someone you found here. Verify who they are, meet in a safe place, never pay to get a job, and be careful with personal information. What happens between users, including interviews, jobs, pay and safety on the job, is between them. bulletin. is not responsible for it.',
      ],
    },
    {
      title: 'Our service and changes',
      body: [
        'We work to keep bulletin. available and accurate, but it is provided as is and as available. We may change, pause or end features, and we may update these terms. If a change matters, we will tell you before it takes effect. Using the app after that means you accept the new terms.',
      ],
    },
    {
      title: 'Disclaimers and limits',
      body: [
        'To the fullest extent the law allows, bulletin. makes no warranties about the service, its availability, or the accuracy of what users post, and is not liable for indirect or consequential losses, lost wages or opportunities, or for anything users do or fail to do. Our total liability to you for any claim is limited to the greater of the amount you paid us in the past 12 months (bulletin. is free to use today) or one hundred US dollars. Some places do not allow some of these limits, so they apply only as far as the law permits.',
      ],
    },
    {
      title: 'Governing law',
      body: [
        'These terms are governed by the laws of the United States and the state in which bulletin. is based, without regard to conflict-of-law rules. Any dispute will be handled in the courts of that state, unless the law gives you the right to bring it somewhere else.',
      ],
    },
    {
      title: 'Contact us',
      body: ['Questions about these terms: ' + email + ' or call or text ' + phone],
    },
  ],
};

const termsEs: LegalDoc = {
  title: 'Términos de servicio',
  updated: 'Última actualización: 10 de diciembre de 2026',
  intro:
    'Estos términos son el acuerdo entre tú y bulletin. cuando usas la app y el sitio web. Al crear una cuenta o usar bulletin., aceptas estos términos y nuestra Política de privacidad. Si no estás de acuerdo, por favor no uses el servicio.',
  sections: [
    {
      title: 'Qué es bulletin.',
      body: [
        'bulletin. es un lugar donde quienes buscan trabajo en los oficios y las empresas pueden encontrarse y hablar. Somos una plataforma. No empleamos a quienes buscan trabajo, no somos parte de ningún empleo ni contrato entre usuarios y no garantizamos ningún trabajo, contratación, candidato, pago ni resultado.',
      ],
    },
    {
      title: 'Quién puede usarla',
      bullets: [
        'Debes tener al menos 18 años y poder aceptar un acuerdo vinculante.',
        'Debes dar información veraz y mantenerla actualizada.',
        'Puedes tener una sola cuenta. Mantén tu contraseña en privado. Eres responsable de lo que ocurra con tu cuenta.',
        'Las empresas deben estar autorizadas para contratar en nombre del negocio que representan.',
      ],
    },
    {
      title: 'Cuentas de empleador',
      body: [
        'Las cuentas de empleador nuevas se revisan antes de poder publicar empleos, enviar intereses o escribir a otras personas. Mientras no te aprueben puedes explorar, pero no participar. Buscamos revisar en un día hábil, pero no prometemos un plazo.',
        'Podemos aprobar, pedir más información o rechazar una solicitud, y más adelante podemos retirar los empleos de un empleador o limitar una cuenta si la información resulta ser falsa o se incumplen las reglas. Mantén tu licencia y tu seguro vigentes: podemos pedirte un certificado nuevo cuando venza.',
        'Si pides un código de texto, aceptas recibir mensajes de texto de la cuenta, como ese código. Pueden aplicar tarifas de mensajes y datos.',
      ],
    },
    {
      title: 'Invitados',
      body: [
        'Puedes explorar como invitado sin cuenta. Los invitados ven los perfiles reales borrosos y no pueden enviar intereses ni mensajes. Al crear una cuenta se desbloquea toda la app.',
      ],
    },
    {
      title: 'Sé honesto',
      bullets: [
        'Di que tienes una certificación, licencia, seguro o experiencia solo si es cierto. No subas documentos que no sean tuyos o que hayan sido alterados.',
        'Una insignia de verificación significa que nuestros revisores vieron documentos que parecían válidos en ese momento. No es una garantía, un aval ni una verificación de antecedentes, y las empresas deben hacer sus propias comprobaciones antes de contratar.',
        'Los empleos publicados deben ser reales, vigentes y exactos en pago, horario y requisitos. Cierra o elimina los empleos ya cubiertos.',
      ],
    },
    {
      title: 'Responde a tiempo',
      body: [
        'bulletin. está hecha para que las personas se contesten. Cada conversación tiene un tiempo de respuesta. Responder tarde, o no responder, queda registrado, otros pueden verlo y puede afectar tu calificación. Elige un tiempo de respuesta que puedas cumplir.',
      ],
    },
    {
      title: 'Respeto entre todos',
      body: ['Aceptas no:'],
      bullets: [
        'Acosar, amenazar, discriminar o abusar de nadie, ni enviar contenido de odio, sexual o violento.',
        'Discriminar al contratar por raza, color, religión, sexo, origen nacional, edad, discapacidad ni ninguna otra característica protegida. Las empresas son responsables de cumplir todas las leyes de contratación.',
        'Publicar contenido falso, engañoso, de estafa o spam, ni pedir dinero, depósitos o pagos a nadie para considerarlo para un empleo.',
        'Recopilar información de otras personas para algo distinto a contratar o buscar trabajo en bulletin., ni compartirla fuera de la app.',
        'Usar bots, rastreadores o automatización, interferir con el servicio o intentar romper o evadir su seguridad.',
        'Usar bulletin. para algo ilegal ni hacerte pasar por otra persona o empresa.',
      ],
    },
    {
      title: 'Tu contenido',
      body: [
        'Eres dueño de lo que publicas (tu perfil, fotos, empleos y mensajes). Le das permiso a bulletin. para almacenarlo, mostrarlo y entregarlo para que el servicio funcione, por ejemplo mostrar tu perfil a las empresas o tu mensaje a la persona a quien se lo escribiste. Este permiso termina cuando eliminas el contenido o tu cuenta, salvo el contenido que otras personas ya recibieron en una conversación.',
      ],
    },
    {
      title: 'Reportes y eliminación',
      body: [
        'Si alguien incumple estos términos o te hace sentir inseguro, toca la bandera en su chat o perfil para reportarlo o bloquearlo. El bloqueo es privado: no se le avisa y ninguno de los dos volverá a ver al otro. Un reporte llega a nuestros revisores y también bloquea a esa persona. También puedes escribir a ' +
          email +
          '.',
        'Revisamos los reportes, pero no podemos prometer un resultado ni un plazo de respuesta. Podemos eliminar contenido, limitar funciones o suspender o cerrar cuentas que incumplan estos términos o pongan en riesgo a otras personas, con o sin aviso. Puedes dejar de usar bulletin. y eliminar tu cuenta cuando quieras en Perfil > Ajustes.',
      ],
    },
    {
      title: 'Conocerse y trabajar juntos',
      body: [
        'Usa buen criterio cuando conozcas a alguien que encontraste aquí o trabajes para esa persona. Verifica quién es, reúnete en un lugar seguro, nunca pagues para conseguir un empleo y ten cuidado con tu información personal. Lo que ocurra entre usuarios, incluidas las entrevistas, los empleos, el pago y la seguridad en el trabajo, es asunto entre ellos. bulletin. no es responsable de eso.',
      ],
    },
    {
      title: 'Nuestro servicio y los cambios',
      body: [
        'Nos esforzamos por mantener bulletin. disponible y exacta, pero se ofrece tal cual y según disponibilidad. Podemos cambiar, pausar o terminar funciones y podemos actualizar estos términos. Si un cambio es importante, te avisaremos antes de que entre en vigor. Si sigues usando la app después, aceptas los nuevos términos.',
      ],
    },
    {
      title: 'Exenciones y límites',
      body: [
        'En la mayor medida que permita la ley, bulletin. no da garantías sobre el servicio, su disponibilidad ni la exactitud de lo que publican los usuarios, y no es responsable de pérdidas indirectas o consecuentes, de salarios u oportunidades perdidos, ni de lo que los usuarios hagan o dejen de hacer. Nuestra responsabilidad total hacia ti por cualquier reclamo se limita a lo mayor entre lo que nos hayas pagado en los últimos 12 meses (hoy bulletin. es gratis) o cien dólares estadounidenses. Algunos lugares no permiten algunos de estos límites, así que se aplican solo hasta donde lo permita la ley.',
      ],
    },
    {
      title: 'Ley aplicable',
      body: [
        'Estos términos se rigen por las leyes de los Estados Unidos y del estado donde tiene su sede bulletin., sin considerar las reglas de conflicto de leyes. Cualquier disputa se resolverá en los tribunales de ese estado, salvo que la ley te dé derecho a presentarla en otro lugar.',
      ],
    },
    {
      title: 'Contáctanos',
      body: [
        'Preguntas sobre estos términos: ' + email + ' o llama o envía un mensaje al ' + phone,
      ],
    },
  ],
};

export function legalDoc(kind: 'privacy' | 'terms', language: Language): LegalDoc {
  if (kind === 'privacy') return language === 'es' ? privacyEs : privacyEn;
  return language === 'es' ? termsEs : termsEn;
}
