const bcrypt = require('bcrypt');
const db = require('./db');

async function hashAndUpdatePassword() {
  try {
    const nom = 'YANNICK';
    const plainPassword = 'azerty';
    
    console.log('🔐 Génération du hash bcrypt pour le mot de passe...');
    const hash = await bcrypt.hash(plainPassword, 10);
    console.log('✅ Hash généré:', hash);
    
    console.log('\n📝 Mise à jour de l\'utilisateur dans la base de données...');
    
    db.query(
      'UPDATE utilisateurs SET password = ? WHERE nom = ?',
      [hash, nom],
      (err, result) => {
        if (err) {
          console.error('❌ Erreur lors de la mise à jour:', err.message);
          process.exit(1);
        }
        
        if (result.affectedRows === 0) {
          console.log('⚠️  Aucun utilisateur trouvé avec le nom:', nom);
          console.log('💡 Création de l\'utilisateur...');
          
          db.query(
            'INSERT INTO utilisateurs (nom, password, role) VALUES (?, ?, ?)',
            [nom, hash, 'ADMIN'],
            (err, result) => {
              if (err) {
                console.error('❌ Erreur lors de la création:', err.message);
                process.exit(1);
              }
              console.log('✅ Utilisateur créé avec succès !');
              console.log('   Nom:', nom);
              console.log('   Password:', plainPassword);
              console.log('   Role: ADMIN');
              process.exit(0);
            }
          );
        } else {
          console.log('✅ Mot de passe mis à jour avec succès !');
          console.log('   Nom:', nom);
          console.log('   Password:', plainPassword);
          console.log(`   ${result.affectedRows} ligne(s) modifiée(s)`);
          process.exit(0);
        }
      }
    );
  } catch (error) {
    console.error('❌ Erreur:', error.message);
    process.exit(1);
  }
}

hashAndUpdatePassword();
