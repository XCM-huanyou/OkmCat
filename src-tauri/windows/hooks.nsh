!macro NSIS_HOOK_PREINSTALL
  ; 覆盖安装/更新时若 OkmCat 仍在运行,先结束它,
  ; 避免 NSIS 覆盖 OkmCat.exe 时报 "Error opening file for writing"。
  ; taskkill 退出码 0=已结束进程,128=未找到,均无需处理;稍作等待让文件锁彻底释放。
  nsExec::ExecToStack 'taskkill /F /T /IM OkmCat.exe'
  Pop $0
  Pop $1
  Sleep 1500
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; Remove legacy <=v4.2 autostart registry value if present
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "OkmCatPet"
!macroend
