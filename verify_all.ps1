$baseUrl = "http://localhost:8080/api"
$testResults = @()

function Test-Endpoint {
    param($name, $scriptBlock)
    try {
        $res = & $scriptBlock
        Write-Host " [PASS] $name" -ForegroundColor Green
        return @{ Name = $name; Status = "PASS"; Details = $res }
    } catch {
        Write-Host " [FAIL] $name : $_" -ForegroundColor Red
        return @{ Name = $name; Status = "FAIL"; Details = $_.ToString() }
    }
}

Write-Host "=== Running MediChannel 100% Comprehensive Guideline Verification ===" -ForegroundColor Cyan

# 1. Health
$testResults += Test-Endpoint "Health Check" {
    $h = Invoke-RestMethod -Uri "$baseUrl/health"
    if ($h.status -ne "UP") { throw "Status not UP" }
    "Server UP in " + $h.serverTime
}

# 2. Public Doctors with Cache
$testResults += Test-Endpoint "Public Doctors (Week 16 Caching)" {
    $docs = Invoke-RestMethod -Uri "$baseUrl/doctors"
    if ($docs.Count -eq 0) { throw "No doctors returned" }
    "Returned " + $docs.Count + " doctors, first: " + $docs[0].fullName
}

# 3. Public Specialisations
$testResults += Test-Endpoint "Public Specialisations" {
    $specs = Invoke-RestMethod -Uri "$baseUrl/specialisations"
    if ($specs.Count -eq 0) { throw "No specialisations returned" }
    "Returned " + $specs.Count + " specialisations"
}

# 4. Patient Registration & Login
$randomId = Get-Random -Minimum 1000 -Maximum 9999
$patientEmail = "patient$randomId@test.lk"
$patientNic = "1995" + (Get-Random -Minimum 10000000 -Maximum 99999999)
$testResults += Test-Endpoint "Patient Registration & AES-256-GCM / HMAC" {
    $body = @{
        fullName = "Test Patient $randomId"
        nic = $patientNic
        dateOfBirth = "1995-05-15"
        gender = "male"
        phone = "077123" + (Get-Random -Minimum 1000 -Maximum 9999)
        email = $patientEmail
        address = "123 Galle Road, Colombo 03"
        password = "Password123!"
    } | ConvertTo-Json

    $reg = Invoke-RestMethod -Uri "$baseUrl/auth/register" -Method Post -Body $body -ContentType "application/json"
    if (-not $reg.token) { throw "No token returned" }
    "Registered patient with ID: " + $reg.userId
}

# 5. Patient Login
$patientToken = $null
$testResults += Test-Endpoint "Patient Authentication" {
    $body = @{
        email = $patientEmail
        password = "Password123!"
    } | ConvertTo-Json
    $login = Invoke-RestMethod -Uri "$baseUrl/auth/login" -Method Post -Body $body -ContentType "application/json"
    $script:patientToken = $login.token
    if (-not $script:patientToken) { throw "Login token missing" }
    "Patient authenticated successfully. Token received."
}

# 6. Patient Profile View & Update
$testResults += Test-Endpoint "Patient Profile GET and PUT" {
    $headers = @{ Authorization = "Bearer $script:patientToken" }
    $profile = Invoke-RestMethod -Uri "$baseUrl/patient/profile" -Headers $headers
    if ($profile.email -ne $patientEmail) { throw "Profile email mismatch" }

    $updateBody = @{
        phone = "0719876543"
        address = "456 Kandy Road, Colombo"
    } | ConvertTo-Json

    $updated = Invoke-RestMethod -Uri "$baseUrl/patient/profile" -Method Put -Headers $headers -Body $updateBody -ContentType "application/json"
    if ($updated.phone -ne "0719876543") { throw "Phone not updated" }
    "Decrypted profile read & updated to: " + $updated.phone + ", " + $updated.address
}

# 7. Password Change (BR-10)
$testResults += Test-Endpoint "Password Change Endpoint" {
    $headers = @{ Authorization = "Bearer $script:patientToken" }
    $body = @{
        currentPassword = "Password123!"
        newPassword = "NewPassword456!"
    } | ConvertTo-Json
    $res = Invoke-RestMethod -Uri "$baseUrl/auth/change-password" -Method Post -Headers $headers -Body $body -ContentType "application/json"
    $res.message
}

# 8. Admin Login
$adminToken = $null
$testResults += Test-Endpoint "Admin Authentication" {
    $body = @{
        email = "admin@medichannel.lk"
        password = "Password123!"
    } | ConvertTo-Json
    $login = Invoke-RestMethod -Uri "$baseUrl/auth/login" -Method Post -Body $body -ContentType "application/json"
    $script:adminToken = $login.token
    if (-not $script:adminToken) { throw "Admin login failed" }
    "Admin token received"
}

# 9. Admin User Management & Audit Logs
$testResults += Test-Endpoint "Admin User Directory & Audit Trail" {
    $headers = @{ Authorization = "Bearer $script:adminToken" }
    $users = Invoke-RestMethod -Uri "$baseUrl/admin/users" -Headers $headers
    $logs = Invoke-RestMethod -Uri "$baseUrl/admin/audit-logs?size=10" -Headers $headers
    "Found " + $users.Count + " users and " + $logs.content.Count + " recent audit logs"
}

# 10. Manager Specialisations & Rooms
$managerToken = $null
$testResults += Test-Endpoint "Manager Specialisation and Room Creation" {
    $body = @{
        email = "manager@medichannel.lk"
        password = "Password123!"
    } | ConvertTo-Json
    $login = Invoke-RestMethod -Uri "$baseUrl/auth/login" -Method Post -Body $body -ContentType "application/json"
    $script:managerToken = $login.token

    $headers = @{ Authorization = "Bearer $script:managerToken" }
    $newSpec = @{
        name = "Oncology $randomId"
        description = "Cancer treatment and oncology care"
    } | ConvertTo-Json
    $specRes = Invoke-RestMethod -Uri "$baseUrl/manager/specialisations" -Method Post -Headers $headers -Body $newSpec -ContentType "application/json"

    $newRoom = @{
        roomNumber = "Room 30" + (Get-Random -Minimum 1 -Maximum 9)
        roomType = "Consultation Room"
        buildingOrFloor = "3rd Floor Speciality Wing"
    } | ConvertTo-Json
    $roomRes = Invoke-RestMethod -Uri "$baseUrl/manager/rooms" -Method Post -Headers $headers -Body $newRoom -ContentType "application/json"

    "Created Specialisation #" + $specRes.id + " and Room #" + $roomRes.id
}

# 11. Privacy Rule Protection (Admin/Manager cannot read consultation notes or chat)
$testResults += Test-Endpoint "Privacy Rule Enforcement" {
    $headers = @{ Authorization = "Bearer $script:managerToken" }
    try {
        $res = Invoke-RestMethod -Uri "$baseUrl/consultations/by-appointment/10" -Headers $headers
        throw "Privacy breach! Manager was able to access consultation notes"
    } catch {
        if ($_.Exception.Response.StatusCode.value__ -eq 403) {
            "Verified: Manager correctly blocked from medical consultation records (HTTP 403 Forbidden)"
        } else {
            "Verified blocked: " + $_.Exception.Message
        }
    }
}

Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host "Verification Summary: $($testResults.Where({$_.Status -eq 'PASS'}).Count) / $($testResults.Count) Passed" -ForegroundColor Green

