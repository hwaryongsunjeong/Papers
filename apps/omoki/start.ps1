param(
    [string]$User = 'svc-staff1',
    [string]$Question
)

# 로컬 오목이를 한 번에 띄운다: Docker(MySQL·Qdrant) → 가상 데이터 시드 → 채팅(대역 서버·인덱서 포함).
# 로컬 개발 전용. 가상 사용자 목록: .\.venv\Scripts\python.exe chat.py --users

$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    if (-not (Test-Path -LiteralPath '.venv/Scripts/python.exe')) {
        throw 'Python 가상환경이 없어요. README의 설치 절차를 먼저 실행하세요.'
    }
    if (-not (Test-Path -LiteralPath '.env')) {
        throw '.env가 없어요. .env.example을 복사해 값을 채우세요.'
    }
    $env:PYTHONIOENCODING = 'utf-8'
    docker compose up -d --wait
    if ($LASTEXITCODE -ne 0) { throw 'Docker 기동 실패. Docker Desktop이 켜져 있는지 확인하세요.' }
    & ./.venv/Scripts/python.exe -m standins.seed
    if ($LASTEXITCODE -ne 0) { throw '가상 데이터 시드 실패. MySQL 상태를 확인하세요.' }
    $chatArguments = @('chat.py', '--local', '--user', $User)
    if ($PSBoundParameters.ContainsKey('Question')) { $chatArguments += @('--question', $Question) }
    & ./.venv/Scripts/python.exe @chatArguments
    $chatExitCode = $LASTEXITCODE
}
finally {
    Pop-Location
}
exit $chatExitCode
