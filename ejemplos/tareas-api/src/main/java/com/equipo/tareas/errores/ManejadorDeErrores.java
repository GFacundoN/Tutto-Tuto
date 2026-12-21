package com.equipo.tareas.errores;

import com.equipo.tareas.tarea.TareaNoEncontrada;
import com.equipo.tareas.tarea.TareaSinResponsable;
import com.equipo.tareas.usuario.UsuarioNoEncontrado;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class ManejadorDeErrores extends ResponseEntityExceptionHandler {

  @ExceptionHandler(TareaNoEncontrada.class)
  public ProblemDetail noEncontrada(TareaNoEncontrada e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
  }

  @ExceptionHandler(TareaSinResponsable.class)
  public ProblemDetail sinResponsable(TareaSinResponsable e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
  }

  @ExceptionHandler(UsuarioNoEncontrado.class)
  public ProblemDetail usuarioNoEncontrado(UsuarioNoEncontrado e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, e.getMessage());
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException e, HttpHeaders headers, HttpStatusCode status, WebRequest pedido) {
    Map<String, String> campos = new LinkedHashMap<>();
    e.getBindingResult().getFieldErrors()
        .forEach(error -> campos.putIfAbsent(error.getField(), error.getDefaultMessage()));

    var problema = ProblemDetail.forStatusAndDetail(status, "Revisá los datos enviados");
    problema.setProperty("campos", campos);
    return handleExceptionInternal(e, problema, headers, status, pedido);
  }
}
