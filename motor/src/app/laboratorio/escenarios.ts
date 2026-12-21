/** Situaciones para arrancar el laboratorio con algo ya hecho. */
export interface Escenario {
  id: string;
  titulo: string;
  /** Qué hay y qué se puede probar. */
  idea: string;
  preparacion: string;
}

const TIENDA = `
git init
echo "# Mercadito" > LEEME.md
git add .
git commit -m "Primer commit"
echo "Yerba 4500" > precios.txt
echo "Café 7800" >> precios.txt
git add .
git commit -m "Agrega la lista de precios"
`;

export const ESCENARIOS: Escenario[] = [
  {
    id: 'vacio',
    titulo: 'Desde cero',
    idea: 'Una carpeta vacía. Empezá con `git init`.',
    preparacion: '',
  },
  {
    id: 'ramas',
    titulo: 'Dos ramas',
    idea: 'main y envios avanzaron cada una por su lado. Probá `git merge envios`, volvé a empezar, y probá con `git rebase envios` para ver la diferencia.',
    preparacion: `${TIENDA}
git switch -c envios
echo "Retiro en el local" > envios.txt
git add .
git commit -m "Agrega el retiro en el local"
echo "Envío a domicilio" >> envios.txt
git commit -am "Agrega el envío a domicilio"
git switch main
echo "Mate 9500" >> precios.txt
git commit -am "Suma el mate"`,
  },
  {
    id: 'conflicto',
    titulo: 'Un conflicto',
    idea: 'Las dos ramas cambiaron el mismo precio. Corré `git merge oferta`, abrí `precios.txt`, elegí qué queda y terminá con `git add precios.txt` y `git commit`.',
    preparacion: `${TIENDA}
git switch -c oferta
echo "Yerba 3900" > precios.txt
echo "Café 7800" >> precios.txt
git commit -am "Baja la yerba por la oferta"
git switch main
echo "Yerba 5200" > precios.txt
echo "Café 7800" >> precios.txt
git commit -am "Actualiza el precio de la yerba"`,
  },
  {
    id: 'equipo',
    titulo: 'Beto se adelantó',
    idea: 'Tenés un commit sin subir y Beto ya subió el suyo. Probá `git push`, leé el rechazo y resolvelo. Con `@beto` adelante, el comando corre en la compu de Beto.',
    preparacion: `${TIENDA}
git remote add origin https://github.com/mercadito/tienda.git
git push -u origin main
@beto git clone https://github.com/mercadito/tienda.git
@beto cd tienda
@beto echo "Lunes a sábado de 9 a 20" > horarios.txt
@beto git add .
@beto git commit -m "Agrega los horarios"
@beto git push
echo "Av. Colón 1234" > direccion.txt
git add .
git commit -m "Agrega la dirección"`,
  },
  {
    id: 'rescate',
    titulo: 'Perdí un commit',
    idea: 'Alguien corrió `git reset --hard` de más y desaparecieron dos commits. Mirá `git reflog` y traelos de vuelta.',
    preparacion: `${TIENDA}
echo "Efectivo y transferencia" > pagos.txt
git add .
git commit -m "Agrega los medios de pago"
echo "Tarjeta en 3 cuotas" >> pagos.txt
git commit -am "Suma las cuotas"
git reset --hard HEAD~2`,
  },
];
