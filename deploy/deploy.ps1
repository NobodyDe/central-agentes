# O "um clique": compila as imagens no seu PC, envia para o GHCR e manda a VM atualizar.
# Rode de qualquer pasta:  .\deploy\deploy.ps1 -Server root@74.249.177.107 [-Key <chave>] [-Tag <sha>]
#   sem -Tag: tag = commit atual (git rev-parse HEAD); compila, marca "latest" e envia as duas tags.
#   com -Tag: NÃO compila nem envia; só reaponta a VM para aquela tag já publicada (rollback).
#   -Key: chave privada SSH. Sem ela vale a identidade padrão (é o caso do CI).
#Requires -Version 7.3
param(
    [Parameter(Mandatory)] [string]$Server,
    [string]$Key,
    [ValidatePattern('^[A-Za-z0-9_.-]+$')] [string]$Tag # vai para a linha de comando da VM: só caracteres seguros
)

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $true # build quebrou? Para aqui, antes de enviar imagem velha.

Set-Location (Split-Path $PSScriptRoot) # o compose usa caminhos a partir da raiz do repositório

$compose = "deploy/docker-compose.yml"
$remoteDir = "/opt/central-agentes"
$images = "ghcr.io/nobodyde/central-agentes-api", "ghcr.io/nobodyde/central-agentes-app"
$sshOpts = $Key ? @("-i", $Key, "-o", "IdentitiesOnly=yes") : @()

# PowerShell não diferencia maiúsculas: $tag seria o mesmo que o parâmetro $Tag. Por isso $sha.
if ($Tag) {
    $sha = $Tag
} else {
    $sha = git rev-parse HEAD
    $env:TAG = $sha
    # O compose exige o env_file mesmo no build. Vazio basta: ele é ignorado pelo git e pelo .dockerignore, e nunca vai para a VM.
    if (-not (Test-Path deploy/.env)) { New-Item deploy/.env -ItemType File | Out-Null }
    docker compose -f $compose build
    # "latest" vem ANTES do push: assim as duas tags saem da mesma imagem recém-compilada.
    foreach ($image in $images) { docker tag "${image}:$sha" "${image}:latest" }
    foreach ($image in $images) {
        docker push "${image}:$sha"
        docker push "${image}:latest"
    }
}

# O .env da VM nunca sai daqui nem volta: só o compose é copiado.
scp @sshOpts $compose "${Server}:$remoteDir/docker-compose.yml"
# O TAG vai para o .env da VM (o arquivo que o compose lê): assim um "docker compose up -d" manual depois
# continua na mesma versão, em vez de voltar para "latest" e desfazer um rollback. O $sha é só hex ou [A-Za-z0-9_.-].
# O '$a\' do sed garante a quebra de linha final: sem ela, o TAG= grudaria no fim da última variável do .env.
# --wait: só termina quando a api responde ao healthcheck; se ela não subir, o comando falha aqui.
# O prune apaga só as imagens deste projeto (pelo label); o -a sem filtro apagaria as de outros projetos da VM.
$remote = "cd $remoteDir && test -f .env || { echo 'falta $remoteDir/.env (README, passo 1)' >&2; exit 1; }; " +
    "sed -i -e '/^TAG=/d' -e '`$a\' .env && echo TAG=$sha >> .env && docker compose pull && docker compose up -d --wait && " +
    "docker image prune -af --filter label=org.opencontainers.image.source=https://github.com/NobodyDe/central-agentes"
ssh @sshOpts $Server $remote
