<div align="center">

# OBSIDIAN

### Estética Automotiva de Alta Performance

Landing page institucional de alta conversão para a **OBSIDIAN Auto Detailing** — vitrificação cerâmica, PPF, polimento técnico e proteção automotiva de nível _concours_.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154?logo=react&logoColor=white)](https://tanstack.com/start)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger-88ce02?logo=greensock&logoColor=white)](https://gsap.com)
[![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)](https://vitejs.dev)
[![License](https://img.shields.io/badge/license-Proprietary-lightgrey)](#licença)

</div>

---

## Visão geral

Página única com SSR, construída para ser rápida, fluida e visualmente premium — coerente com o posicionamento de uma marca de detalhamento automotivo de alto padrão. A tese do projeto é que **o movimento é parte do produto**: um hero cinematográfico cuja sequência de frames é "rebobinada" pelo scroll, uma linha de luz contínua que atravessa a página inteira, e microinterações que reforçam a ideia de precisão obsessiva que o serviço vende.

Sem backend, sem estado global e sem chamadas de API — conteúdo estático servido via SSR, o que mantém o projeto simples de manter e muito rápido de carregar.

## Stack técnica

| Camada               | Tecnologia                                                                                    | Por quê                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Framework            | [TanStack Start](https://tanstack.com/start)                                                  | SSR + roteamento por arquivo sobre Vite, sem a complexidade de um framework full-stack                    |
| Roteamento / dados   | [TanStack Router](https://tanstack.com/router) · [TanStack Query](https://tanstack.com/query) | Type-safety de rotas ponta a ponta; Query pronto para quando houver dados assíncronos                     |
| UI                   | React 19 + TypeScript                                                                         | Base tipada, componentes de servidor/cliente do React 19                                                  |
| Estilo               | Tailwind CSS v4 (`@theme`)                                                                    | Design tokens centralizados, zero CSS solto                                                               |
| Componentes          | [shadcn/ui](https://ui.shadcn.com) sobre Radix UI                                             | Acessibilidade e composição sem lock-in de biblioteca                                                     |
| Animação declarativa | [Motion](https://motion.dev)                                                                  | Reveal on scroll, contadores, transições de estado                                                        |
| Animação de scroll   | [GSAP](https://gsap.com) + ScrollTrigger / ScrollToPlugin                                     | Pin do hero, scrub de vídeo e desenho do rastro — controle frame a frame que springs declarativos não dão |
| Build/Deploy         | Vite 8 + Nitro                                                                                | Build único, múltiplos presets de deploy                                                                  |
| Qualidade            | ESLint + Prettier + TypeScript strict                                                         | Consistência de código automatizada                                                                       |

## Destaques de implementação

- **Hero cinematográfico com scrub de canvas** — a seção cresce para ~2,5–3,1 viewports de altura (esse excedente é a "trilha" de scroll) e um wrapper interno fica pinado por cima enquanto ela rola, alternando `position: fixed`/`absolute` por JS a cada tick de scroll — `sticky` nativo não funciona aqui porque o `overflow-x-hidden` do `<main>` muda o containing block do CSS. A cada tick, o progresso de scroll seleciona um frame já pré-carregado (92 JPGs extraídos de `carro.mp4`) e o desenha num `<canvas>` via `drawImage` com cover-fit manual — nada de `<video>`: seek em vídeo força decode a cada tick e derruba frames sob scroll rápido, enquanto blitar uma imagem já decodificada é praticamente grátis. Toda a coreografia vive em `sections/hero/use-hero-scroll-scrub.ts`, `use-frame-sequence.ts` e `canvas-draw.ts`, separada da marcação.
- **Rastro de luz contínuo** (`common/ScrollTrail.tsx`) — um único caminho SVG serpentino gerado por código a partir da altura real do bloco, desenhado por `stroke-dashoffset` conforme o scroll, com um losango da marca correndo na ponta e nós que acendem quando ele passa. A geometria se regenera via `ResizeObserver`, então continua correta ao adicionar seções.
- **Medidor de brilho** (`common/GlossHud.tsx`) — leitura fixa no canto que sobe de 72 a 98 GU ("gloss units", a unidade real de um glossmeter) conforme a página desce. Ancorado a um elemento, não a porcentagens fixas do documento.
- **Navbar flutuante** — cola no topo em tela cheia e se desprende numa pílula de vidro fumê ao rolar, com scroll-spy por `IntersectionObserver` e menu mobile em portal.
- **Cursor customizado** (`common/CustomCursor.tsx`) — o CSS global esconde o cursor nativo em ponteiros finos, então este componente carrega todas as affordances: estado de hover, de clique e de arraste (o comparador antes/depois não teria outra forma de anunciar que se arrasta).
- **Arquitetura orientada a seções** — cada bloco (`Hero`, `Services`, `Gallery`, `Process`, `Packages`, `Faq`...) é um componente isolado em `src/components/sections/`, alimentado por dados tipados em `src/constants/`. Adicionar ou reordenar seções não exige tocar em lógica de página.
- **SSR com tratamento de erro dedicado** — `server.ts` / `start.ts` centralizam o entrypoint e o middleware de captura de erros (`lib/error-capture.ts`, `lib/error-page.ts`), evitando telas brancas em produção.

## Notas de engenharia

Decisões não óbvias que valem registro — todas nasceram de um bug real, e cada uma está comentada no código.

<details>
<summary><b>O pin do GSAP reparenta o DOM e derruba o React</b></summary>

`ScrollTrigger` com `pin: true` e `pinSpacing` envolve o elemento fixado num `.pin-spacer` — ou seja, move o `<section>` do hero para dentro de um wrapper que o React não conhece. Qualquer nó que o React precise montar **usando o hero como referência de inserção** falha:

```
NotFoundError: Failed to execute 'insertBefore' on 'Node':
The node before which the new node is to be inserted is not a child of this node.
```

Era exatamente o caso do overlay do menu mobile, irmão do header: a página inteira caía no error boundary. A correção é montá-lo com `createPortal(..., document.body)`, que também é onde um modal deve viver.

O hero em si não usa mais `pin: true` — a versão atual (`use-hero-scroll-scrub.ts`) pina o wrapper por JS, alternando `position: fixed`/`absolute`, então esse reparenting específico não acontece mais. O portal do menu mobile continua onde estava (é o lugar certo para um overlay de qualquer forma), mas o aviso geral vale para qualquer seção que volte a usar `ScrollTrigger` com `pin: true`: **qualquer elemento novo renderizado como irmão de uma seção pinada por `ScrollTrigger` corre o mesmo risco.**

</details>

<details>
<summary><b>O <code>clip-path</code> do reveal travava o próprio IntersectionObserver</b></summary>

O `Reveal` em modo `mask` esconde o conteúdo com `clip-path: inset(0% 0% 100% 0%)` e o revela quando o `useInView` o reporta na tela. O problema: o Chrome **considera o `clip-path` no cálculo da interseção**, então a área observável do elemento colapsa para zero — e com o `rootMargin: "-80px"` do hook, o observer passa a reportar `isIntersecting: false`. O clip que causou isso nunca é removido. Deadlock.

Medido isoladamente:

| elemento observado           | `rootMargin` | `isIntersecting` |
| ---------------------------- | ------------ | ---------------- |
| normal                       | `0px`        | `true`           |
| `clip-path: inset(0 0 100%)` | `0px`        | `true` (ratio 0) |
| `clip-path: inset(0 0 100%)` | `-80px`      | **`false`**      |

O sintoma eram imagens da vitrine e da galeria que **carregavam mas nunca apareciam**, de forma intermitente — dependia de o primeiro callback do observer chegar antes ou depois de o clip ser aplicado. A correção é separar o elemento observado do elemento animado: o `ref` fica num wrapper sem estilo, então a geometria medida nunca é alterada pela própria animação.

</details>

<details>
<summary><b>Vidro transparente vs. vidro fumê</b></summary>

Os painéis `glass` eram translúcidos o bastante para o rastro de luz atravessá-los e ir competir com o corpo de texto. A base tintada sob o brilho (`glass` a 78%, `glass-strong` a 90%) faz os painéis **ocluírem** o que passa atrás — a linha entra no card e desaparece. O mesmo ajuste resolveu a navbar, cujos links sumiam quando um quadro claro passava sob a pílula.

</details>

<details>
<summary><b>Escalar uma camada composta pixeliza</b></summary>

O anel do cursor crescia no hover via `transform: scale(1.75)`. O navegador rasteriza a camada no tamanho de layout e **amplia a textura**, o que deixava a borda visivelmente serrilhada. A correção é animar largura e altura reais e reservar `scale` apenas para reduzir (reduzir só reamostra para baixo). Como o tamanho só muda na troca de estado — nunca por movimento do mouse — não há custo de layout por frame.

</details>

<details>
<summary><b>ScrollTrigger fixa posições antes do layout assentar</b></summary>

O trigger do rastro grava o offset da seção no momento em que é criado, mas esse offset ainda está mudando: o overlay de intro segura a página numa altura diferente e o spacer do pin do hero só existe depois que o ScrollTrigger o insere. Sem recalcular, a linha corria cerca de um viewport fora de fase com o conteúdo. Ele agora refaz o cálculo quando o preloader sai e no `load`, e sincroniza o tween com a posição de scroll na montagem.

</details>

<details>
<summary><b>O blend adaptativo do cursor não sobreviveu à paleta</b></summary>

`mix-blend-difference` é o truque usual para um cursor legível em fundo claro e escuro, mas ele inverte contra o que está abaixo: sobre o vídeo azul-esverdeado do hero, o anel prateado saía **âmbar**. Trocado por prata fixo com um contorno escuro de 1px, que se lê tanto na pílula branca do CTA quanto nas fotos claras da galeria.

</details>

## Responsividade e acessibilidade

- **Breakpoints verificados**: 390, 768, 1024, 1280 e 1920 px — sem scroll horizontal em nenhum deles.
- A navbar entra no layout inline em `lg` (1024px). Abaixo disso usa o menu em portal, porque em 768px o logo, cinco links e o CTA não caberiam sem colidir.
- O rastro de luz recua para 40% de opacidade abaixo de `md`: telas estreitas não têm respiro lateral e ele precisa cruzar a coluna de texto.
- `prefers-reduced-motion` é respeitado em toda parte — o cursor customizado e o medidor de brilho não montam, o rastro aparece completo e estático, e as transições globais são neutralizadas no CSS.
- Menu mobile com `role="dialog"`, `aria-modal`, foco movido para o primeiro link e scroll do body travado. FAQ como disclosure com `aria-expanded`/`aria-controls`. Navegação por teclado com `:focus-visible` explícito.

## Como executar

Requer **Node 20+** (desenvolvido em Node 24).

```bash
# instale as dependências
npm install

# ambiente de desenvolvimento (hot reload)
npm run dev
```

O Vite escolhe a porta livre e a imprime no terminal — normalmente `http://localhost:8080`.

## Scripts

| Comando             | Descrição                                  |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Servidor de desenvolvimento com hot reload |
| `npm run build`     | Build de produção (Vite + Nitro)           |
| `npm run build:dev` | Build em modo development, para debug      |
| `npm run preview`   | Serve o build de produção localmente       |
| `npm run lint`      | Roda o ESLint                              |
| `npm run format`    | Formata o código com Prettier              |

## Estrutura do projeto

```
public/                  Vídeo-fonte do hero (carro.mp4), sequência extraída
                          (hero-frames/frame-001.jpg...), poster, logo e favicons
src/
├── assets/images/       Imagens das seções (hero, galeria, before/after, cta)
├── components/
│   ├── ui/              Componentes shadcn/ui (base, não editar à mão)
│   ├── common/          Primitivos e camadas globais: Reveal, Counter, GlowButton,
│   │                    Eyebrow, Preloader, ScrollProgressBar, ScrollTrail,
│   │                    GlossHud, CustomCursor, SmoothAnchors, AmbientGlow
│   ├── layout/          Navbar (pílula flutuante + scroll-spy + menu em portal), Footer
│   └── sections/        Cada seção da landing page
│       └── hero/        Marcação e coreografia do hero (backdrop, copy, scroll cue,
│                        use-hero-scroll-scrub, use-frame-sequence, canvas-draw)
├── constants/           Dados estáticos das seções (services, packages, faq, nav...)
├── types/               Interfaces TypeScript compartilhadas
├── hooks/               use-mobile, use-scroll-progress, use-isomorphic-layout-effect,
│                        use-prefers-reduced-motion
├── lib/                 gsap (registro central de plugins), app-events (bus de
│                        lifecycle), utils, error-capture / error-page / error-reporting
├── styles/global.css    Tema (Tailwind v4 via @theme) e utilities customizadas
├── routes/              Rotas do TanStack Router (roteamento por arquivo)
├── router.tsx           Configuração do router + QueryClient
├── server.ts/start.ts   Entrypoint SSR e middleware de erro
└── routeTree.gen.ts     Árvore de rotas gerada automaticamente (não editar)
```

> Sem `pages/`, `context/` ou `App.tsx`: o roteamento já é por arquivo e não há
> estado global nem chamadas de API hoje. Se isso mudar, `context/` (providers)
> e `services/` (chamadas HTTP) são os lugares naturais para crescer.

## Deploy

O projeto builda com Vite + Nitro, cujo preset está fixado em **Vercel**:

```ts
// vite.config.ts
export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
  nitro: { preset: "vercel" },
});
```

1. Importe o repositório na Vercel (Framework Preset: **Other** — o Nitro cuida do build).
2. Build Command: `npm run build`. Output gerenciado pelo adapter Vercel do Nitro (`.vercel/output`).
3. Configure variáveis de ambiente, se houver, em _Project Settings → Environment Variables_.

`public/hero-frames/` (92 JPGs extraídos de `carro.mp4`, ~4,2 MB no total) é pré-carregado inteiro no mount do hero — ver `use-frame-sequence.ts`. `carro.mp4` em si (~7,4 MB, 2268x912, com áudio embutido) fica em `public/` só como fonte para reextrair a sequência caso a duração/qualidade mude; ele não é mais servido ao visitante. Se o hero pesar no First Contentful Paint, os caminhos são: reduzir `FRAME_COUNT`/resolução dos JPGs, mover a sequência para um CDN, ou adiar o preload até a seção entrar em viewport. `car-poster.jpg` continua sendo o frame inicial mostrado antes do preload terminar.

## Notas de manutenção

- Há dois lockfiles no repositório (`package-lock.json` e `bun.lock`). Escolha um gerenciador e remova o outro para evitar divergência de versões.
- `routeTree.gen.ts` e `tsconfig.tsbuildinfo` são artefatos gerados — não editar manualmente.
- Plugins do GSAP são registrados **uma única vez** em `lib/gsap.ts`. Importe sempre desse módulo, nunca de `gsap` direto, para não duplicar registro nem perder o easing da marca.

## Licença

Projeto proprietário — todos os direitos reservados à OBSIDIAN Auto Detailing.
