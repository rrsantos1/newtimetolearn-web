import Head from "next/head";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { useRouter } from "next/router";

export default function PrivacyPage() {
  const { locale } = useRouter();
  const isEnglish = locale === "en";

  return (
    <>
      <Head>
        <title>{isEnglish ? "Privacy Policy | TimeToLearn" : "Política de Privacidade | TimeToLearn"}</title>
        <meta name="description" content={isEnglish ? "Learn how TimeToLearn handles account information, essential cookies and advertising preferences." : "Saiba como o TimeToLearn trata dados de cadastro, cookies essenciais e preferências de publicidade."} />
      </Head>
      <main className="min-h-screen bg-background">
      <PublicHeader />
      <article className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 lg:px-10">
        <h1 className="text-3xl font-extrabold text-dark">
          {isEnglish ? "Privacy Policy" : "Política de Privacidade"}
        </h1>
        <p className="mt-3 text-sm text-muted">
          {isEnglish ? "Last updated: December 15, 2026." : "Última atualização: 15 de dezembro de 2026."}
        </p>
        {isEnglish ? (
          <div className="mt-8 space-y-6 text-sm leading-7 text-muted">
            <section><h2 className="text-lg font-bold text-dark">1. Data and purpose</h2><p>TimeToLearn processes account and profile information, authentication data, educational activities, progress and platform usage information to provide and protect its services, support teachers and students, and improve the platform.</p></section>
            <section><h2 className="text-lg font-bold text-dark">2. Essential cookies</h2><p>Essential cookies are used for authentication, session security and core platform functionality. They cannot be disabled through the advertising preference control because they are necessary to provide the requested service.</p></section>
            <section><h2 className="text-lg font-bold text-dark">3. Advertising and Google AdSense</h2><p>If you accept advertising cookies, Google AdSense may use cookies, device identifiers, IP address and similar technologies to deliver, limit, measure and report ads, subject to Google&apos;s terms and policies. If you refuse, the AdSense script and advertising units are not loaded by this application. Google may process information as an independent controller under its own privacy terms.</p><p>Learn more at <a className="font-semibold text-primary underline" href="https://policies.google.com/technologies/ads" target="_blank" rel="noreferrer">Google advertising technologies</a> and <a className="font-semibold text-primary underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google Privacy Policy</a>.</p></section>
            <section><h2 className="text-lg font-bold text-dark">4. Minors</h2><p>TimeToLearn is an educational platform used by teachers and students, including teenagers. Advertising personalization is not intentionally based on students&apos; educational performance or activity history. Where applicable, advertising and data processing for minors are subject to additional legal and platform safeguards. Please contact us if you have questions about a minor&apos;s data.</p></section>
            <section><h2 className="text-lg font-bold text-dark">5. Your choices and rights</h2><p>You can refuse advertising cookies using the preference notice. To change your choice later, clear the site&apos;s local storage and reload the page. You may also exercise applicable data protection rights, including access, correction and deletion, through the platform&apos;s support channels.</p></section>
            <section><h2 className="text-lg font-bold text-dark">6. Contact</h2><p>For privacy questions or requests, use the support channels available on TimeToLearn.</p></section>
          </div>
        ) : (
          <div className="mt-8 space-y-6 text-sm leading-7 text-muted">
            <section><h2 className="text-lg font-bold text-dark">1. Dados e finalidades</h2><p>O TimeToLearn trata informações de cadastro e perfil, dados de autenticação, atividades educacionais, progresso e informações de uso da plataforma para prestar e proteger seus serviços, apoiar professores e alunos e aprimorar a plataforma.</p></section>
            <section><h2 className="text-lg font-bold text-dark">2. Cookies essenciais</h2><p>Cookies essenciais são utilizados para autenticação, segurança da sessão e funcionamento básico da plataforma. Eles não podem ser desativados pelo controle de preferências de publicidade, pois são necessários para prestar o serviço solicitado.</p></section>
            <section><h2 className="text-lg font-bold text-dark">3. Publicidade e Google AdSense</h2><p>Se você aceitar os cookies de publicidade, o Google AdSense poderá utilizar cookies, identificadores de dispositivo, endereço IP e tecnologias semelhantes para veicular, limitar, medir e gerar relatórios de anúncios, conforme os termos e políticas do Google. Se você recusar, esta aplicação não carregará o script do AdSense nem suas unidades de publicidade. O Google poderá tratar informações como controlador independente, conforme seus próprios termos de privacidade.</p><p>Saiba mais sobre as <a className="font-semibold text-primary underline" href="https://policies.google.com/technologies/ads?hl=pt-BR" target="_blank" rel="noreferrer">tecnologias de publicidade do Google</a> e a <a className="font-semibold text-primary underline" href="https://policies.google.com/privacy?hl=pt-BR" target="_blank" rel="noreferrer">Política de Privacidade do Google</a>.</p></section>
            <section><h2 className="text-lg font-bold text-dark">4. Crianças e adolescentes</h2><p>O TimeToLearn é uma plataforma educacional utilizada por professores e alunos, inclusive adolescentes. A personalização de anúncios não é intencionalmente baseada no desempenho educacional ou no histórico de atividades dos alunos. Quando aplicável, a publicidade e o tratamento de dados de menores de idade observarão as salvaguardas legais e as regras adicionais das plataformas utilizadas. Entre em contato pelos canais de suporte caso tenha dúvidas sobre dados de um menor.</p></section>
            <section><h2 className="text-lg font-bold text-dark">5. Suas escolhas e direitos</h2><p>Você pode recusar cookies de publicidade pelo aviso de preferências. Para alterar sua escolha posteriormente, limpe o armazenamento local deste site e recarregue a página. Você também pode exercer os direitos previstos na legislação de proteção de dados, incluindo acesso, correção e exclusão, pelos canais de suporte da plataforma.</p></section>
            <section><h2 className="text-lg font-bold text-dark">6. Contato</h2><p>Para dúvidas ou solicitações relacionadas à privacidade, utilize os canais de suporte disponíveis no TimeToLearn.</p></section>
          </div>
        )}
      </article>
      <PublicFooter />
      </main>
    </>
  );
}
