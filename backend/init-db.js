const mysql = require('mysql2');

// Première connexion sans sélectionner de base de données
const connection = mysql.createConnection({
  host: "127.0.0.1",
  port: 3307,
  user: "root",
  password: ""
});

// Créer la base de données et la table
connection.connect((err) => {
  if (err) {
    console.error('❌ Erreur de connexion:', err);
    return;
  }
  console.log('✅ Connecté à MySQL');

  // Créer la base de données
  connection.query('CREATE DATABASE IF NOT EXISTS assurance_db', (err) => {
    if (err) {
      console.error('❌ Erreur lors de la création de la base de données:', err);
      return;
    }
    console.log('✅ Base de données assurance_db créée ou déjà existante');

    // Utiliser la base de données
    connection.query('USE assurance_db', (err) => {
      if (err) {
        console.error('❌ Erreur lors de la sélection de la base de données:', err);
        return;
      }

      // Créer la table societes
      const createTableSQL = `
        CREATE TABLE IF NOT EXISTS societes (
          id INT AUTO_INCREMENT PRIMARY KEY,
          nom VARCHAR(255) NOT NULL,
          type VARCHAR(100),
          contact VARCHAR(255),
          nomInterlo VARCHAR(255),
          contactInterlo VARCHAR(255),
          fonction VARCHAR(100),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;

      connection.query(createTableSQL, (err) => {
        if (err) {
          console.error('❌ Erreur lors de la création de la table:', err);
          return;
        }
        console.log('✅ Table societes créée ou déjà existante');
        
        // Insérer une société de test
        const testSociete = {
          nom: "Société Test",
          type: "Assurance",
          contact: "contact@test.com",
          nomInterlo: "Interlocuteur Test",
          contactInterlo: "+22501020304"
        };
        
        connection.query('INSERT INTO societes SET ?', testSociete, (err) => {
          if (err) {
            console.error('❌ Erreur lors de l\'insertion du test:', err);
          } else {
            console.log('✅ Données de test insérées');
          }
          
          // Vérifier le contenu
          connection.query('SELECT * FROM societes', (err, results) => {
            if (err) {
              console.error('❌ Erreur lors de la lecture:', err);
            } else {
              console.log('📋 Sociétés dans la base:', results);
            }
            connection.end();
          });
        });
      });
    });
  });
});