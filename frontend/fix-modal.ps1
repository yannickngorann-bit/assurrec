$filePath = "C:\Users\KSOMS\Desktop\AssurRec\frontend\src\pages\FacturesPage.jsx"
$content = Get-Content $filePath -Raw

# Remplacer la section modale complète
$oldModal = @"
      {/* Modal de duplication */}
      {showDuplicateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999]">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6 z-[10000]">
"@

$newModal = @"
      {/* Modal de duplication */}
      <Modal isOpen={showDuplicateModal} onClose={() => setShowDuplicateModal(false)}>
"@

$content = $content.Replace($oldModal, $newModal)

# Remplacer la fermeture de la modale
$content = $content.Replace("          </div>`r`n        </div>`r`n      )}", "      </Modal>")
$content = $content.Replace("          </div>`n        </div>`n      )}", "      </Modal>")

Set-Content $filePath -Value $content -NoNewline
Write-Host "Modale corrigée avec succès!"
