package com.equipo.tareas.tarea;

import static org.assertj.core.api.Assertions.assertThat;

import com.equipo.tareas.usuario.Rol;
import com.equipo.tareas.usuario.Usuario;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;

@DataJpaTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class ConsultasTest {

  @Autowired TareaRepository tareas;
  @Autowired TestEntityManager base;
  @Autowired EntityManagerFactory fabrica;

  Statistics medidas;

  @BeforeEach
  void tresTareasDeTresPersonas() {
    for (int i = 1; i <= 3; i++) {
      var persona = base.persist(new Usuario("Persona " + i, i + "@equipo.com", "hash", Rol.MIEMBRO));
      base.persist(new Tarea("Tarea " + i, null, persona));
    }
    base.flush();
    base.clear();
    medidas = fabrica.unwrap(SessionFactory.class).getStatistics();
    medidas.clear();
  }

  @Test
  void findAllHaceUnaConsultaPorResponsable() {
    tareas.findAll().forEach(tarea -> tarea.getResponsable().getNombre());

    assertThat(medidas.getPrepareStatementCount()).isEqualTo(4); // 1 + 3
  }

  @Test
  void conEntityGraphHaceUnaSola() {
    tareas.findAllByOrderById().forEach(tarea -> tarea.getResponsable().getNombre());

    assertThat(medidas.getPrepareStatementCount()).isEqualTo(1);
  }
}
