#ifndef PackageVersion
  #define PackageVersion "39.0.1"
#endif
[Setup]
AppId=Douglas.NexSQL.App
AppName=NexSQL
AppVersion={#PackageVersion}
AppPublisher=Douglas Correa Cavasso
DefaultDirName={localappdata}\Programs\NexSQL
DefaultGroupName=NexSQL
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UsePreviousAppDir=yes
CloseApplications=yes
RestartApplications=no
WizardStyle=modern
Compression=lzma2
SolidCompression=yes
SetupIconFile=..\APP\web\NexSQL.ico
UninstallDisplayIcon={app}\NexSQL.exe
OutputDir=..\dist\installer
OutputBaseFilename=Instalar_Windows
[Languages]
Name: "brazilianportuguese"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; Flags: unchecked
[Files]
Source: "..\APP\dist\NexSQL\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\NexSQL"; Filename: "{app}\NexSQL.exe"; AppUserModelID: "Douglas.NexSQL.App"
Name: "{userdesktop}\NexSQL"; Filename: "{app}\NexSQL.exe"; AppUserModelID: "Douglas.NexSQL.App"; Tasks: desktopicon
[Run]
Filename: "{app}\NexSQL.exe"; Description: "{cm:LaunchProgram,NexSQL}"; Flags: nowait postinstall skipifsilent
