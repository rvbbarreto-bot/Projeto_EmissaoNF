# Passo a passo — Acesso ao Front e Deploy em VPS Hostinger

Este guia foi atualizado para o cenário de instalação em **VPS Hostinger**.

Objetivos:
- subir backend e frontend em produção;
- configurar domínio, proxy e HTTPS;
- validar acesso do cliente ao front.

> Escopo: projeto `Projeto_EmissaoNF` + frontend `Sistema_Advocacia_SaaS_V2/apps/web-foundation`.

---

## 1) Pré-requisitos no cenário Hostinger

- VPS Hostinger com **Ubuntu 22.04+**.
- Acesso SSH root (ou usuário sudo).
- Domínios/subdomínios já criados no painel DNS da Hostinger:
  - `app.cliente.com` (frontend)
  - `api.cliente.com` (backend)
- PostgreSQL (na VPS ou gerenciado externo).
- Supabase (para auth no front), se aplicável ao ambiente cliente.

Instalar base no VPS:

```bash
sudo apt update
sudo apt install -y git nginx ufw
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm i -g pm2
```

---

## 2) Hardening inicial (recomendado na Hostinger)

### 2.1 Criar usuário de deploy (se estiver em root)

```bash
adduser deploy
usermod -aG sudo deploy
```

### 2.2 Firewall (UFW)

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

### 2.3 DNS no painel da Hostinger

No hPanel da Hostinger (DNS Zone):
- criar/validar `A` para `app.cliente.com` apontando para IP da VPS;
- criar/validar `A` para `api.cliente.com` apontando para IP da VPS.

Testar propagação:

```bash
nslookup app.cliente.com
nslookup api.cliente.com
```

---

## 3) Clonar projeto no VPS

```bash
cd /opt
sudo git clone <URL_DO_REPOSITORIO> emissao-nf
sudo chown -R $USER:$USER /opt/emissao-nf
cd /opt/emissao-nf
```

---

## 4) Backend (API) na VPS Hostinger

### 4.1 Instalar dependências

```bash
cd /opt/emissao-nf
npm install
```

### 4.2 Configurar `.env` do backend

Criar `/opt/emissao-nf/.env`:

```env
DATABASE_URL=postgres://usuario:senha@host:5432/banco
JWT_SECRET=<SEGREDO_FORTE>
INTERNAL_AUTOMACAO_KEY=<CHAVE_INTERNA_FORTE>
FISCAL_INTERNAL_KEY=<CHAVE_INTERNA_FORTE>
PLATFORM_ADMIN_TOKEN=<TOKEN_ADMIN_FORTE>
PG_POOL_MAX=20
```

> Preencher também variáveis adicionais existentes no `.env.example`.

### 4.3 Migrações + build + start

```bash
npm run migrate
npm run build
pm2 start dist/server.js --name emissao-nf-api
pm2 save
pm2 startup
```

### 4.4 Health check local

```bash
curl http://127.0.0.1:3000/health
```

Esperado: `{"status":"ok", ...}`.

---

## 5) Frontend (web-foundation) na VPS Hostinger

### 5.1 Instalar dependências

```bash
cd /opt/emissao-nf/Sistema_Advocacia_SaaS_V2/apps/web-foundation
npm install
```

### 5.2 Configurar `.env` do front

Criar `.env` no diretório do `web-foundation`:

```env
VITE_SUPABASE_URL=<URL_SUPABASE_DO_CLIENTE>
VITE_SUPABASE_ANON_KEY=<ANON_KEY_SUPABASE_DO_CLIENTE>
```

### 5.3 Build

```bash
npm run build
```

Saída esperada: pasta `dist/`.

---

## 6) Nginx na VPS Hostinger

## 6.1 Front (`app.cliente.com`)

Arquivo: `/etc/nginx/sites-available/app.cliente.com`

```nginx
server {
  listen 80;
  server_name app.cliente.com;

  root /opt/emissao-nf/Sistema_Advocacia_SaaS_V2/apps/web-foundation/dist;
  index index.html;

  location / {
    try_files $uri /index.html;
  }
}
```

## 6.2 API (`api.cliente.com`)

Arquivo: `/etc/nginx/sites-available/api.cliente.com`

```nginx
server {
  listen 80;
  server_name api.cliente.com;

  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Ativar e recarregar:

```bash
sudo ln -s /etc/nginx/sites-available/app.cliente.com /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/api.cliente.com /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 7) HTTPS (produção obrigatória)

Na VPS Hostinger:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d app.cliente.com -d api.cliente.com
sudo certbot renew --dry-run
```

---

## 8) Como acessar o front (cliente final)

1. Abrir `https://app.cliente.com`.
2. Fazer login com usuário provisionado.
3. Navegar em:
   - `Dashboard`
   - `Notas fiscais`
   - `Auditoria`
4. Criar nota de teste e validar transições de status.

---

## 9) Checklist pós-deploy (Hostinger)

- DNS propagado para `app` e `api`.
- Front abre e rota SPA funciona em refresh.
- API responde em `https://api.cliente.com/health`.
- PM2 em execução (`pm2 status`).
- Nginx válido (`sudo nginx -t`).
- Certificado HTTPS ativo sem warning.
- Migrações aplicadas no banco.

---

## 10) Operação contínua

### Atualizar versão

```bash
cd /opt/emissao-nf
git pull
npm install
npm run build
npm run migrate
pm2 restart emissao-nf-api

cd /opt/emissao-nf/Sistema_Advocacia_SaaS_V2/apps/web-foundation
npm install
npm run build
sudo systemctl reload nginx
```

### Logs

- API: `pm2 logs emissao-nf-api`
- Nginx access: `/var/log/nginx/access.log`
- Nginx error: `/var/log/nginx/error.log`

---

## 11) Troubleshooting rápido

- **Front em branco:** revisar `.env` do front e refazer build.
- **404 em rota SPA:** garantir `try_files $uri /index.html;`.
- **API fora:** verificar `pm2 status` e porta 3000 local.
- **Erro de banco:** conferir `DATABASE_URL` e migrações.
- **SSL falhando:** confirmar DNS correto no painel Hostinger antes do certbot.

---

## 12) Entrega final para cliente

- URLs finais (`https://app.cliente.com` e `https://api.cliente.com`).
- Usuários iniciais e política de senha.
- Segredos armazenados em cofre seguro.
- Janela de acompanhamento pós-go-live.
