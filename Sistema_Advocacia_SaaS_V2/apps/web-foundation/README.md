# web-foundation — Foundation (auth + contacts + RLS)

Aplicação mínima para validar **Supabase Auth** + leitura de `contacts` com **RLS** no modelo V2.

## Pré-requisitos

1. Projeto Supabase **staging** com migrações `001`–`004` aplicadas (`../../db/README.md`).
2. Seed `../../db/seed/pilot_foundation.sql` executado.
3. Usuário criado em **Authentication**; `../../db/seed/pilot_membership.sql` com seu UUID preenchido.

## Setup

```bash
cd apps/web-foundation
cp .env.example .env
# Editar .env com URL e anon key do staging
npm install
npm run dev
```

Abrir `http://localhost:5174` — login com e-mail/senha do usuário vinculado ao tenant piloto.

## Critério de pronto (Foundation)

- [ ] Login e logout funcionam.
- [ ] Lista de contacts retorna linhas **apenas** do tenant do membership.
- [ ] Segundo tenant + segundo usuário: usuário A **não** vê contacts de B (teste manual ou `../../db/qa/rls_smoke_test.md`).

## Build

```bash
npm run build
```

Saída em `dist/` — pronta para deploy estático (Vercel, Netlify, S3, etc.).
