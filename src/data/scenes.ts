import type { Scene } from '../types'

import { escena1, escena2, escena3, escena4, escena5, escena6 } from './sceneImages'

/**
 * Las 6 escenas del juego.
 *
 * Para añadir una escena nueva: genera la ilustración (sin texto), añádela a
 * sceneImages.ts como data URI, impórtala arriba y añade un objeto a esta
 * lista. Nada más hay que tocar: el juego se adapta solo al número de escenas.
 */
export const SCENES: Scene[] = [
  {
    id: 'paralitico',
    title: 'El paralítico sanado',
    reference: 'Marcos 2:1-12',
    characters: 'Jesús, el paralítico, los cuatro amigos, la multitud y los escribas',
    message: 'La fe verdadera busca a Jesús y ayuda a otros a llegar a Él.',
    clues: [
      'Una casa llena de gente',
      'Cuatro amigos y un hombre en una camilla',
      'La puerta está bloqueada',
      'Abren el techo',
      'Una camilla bajando con cuerdas',
      'Lo ponen justo delante de Jesús',
    ],
    image: escena1,
  },
  {
    id: 'horno',
    title: 'Los tres jóvenes en el horno de fuego',
    reference: 'Daniel 3:25',
    characters: 'Nabucodonosor, Sadrac, Mesac, Abed-nego y el cuarto varón',
    message: 'Dios acompaña a los que le son fieles.',
    clues: [
      'Un horno encendido',
      'Un rey y tres jóvenes fieles',
      'No se postraron ante la estatua',
      'Caminan en el fuego sin quemarse',
      'Entraron tres, pero se ven cuatro',
      'El rey se levanta asombrado',
    ],
    image: escena2,
  },
  {
    id: 'zaqueo',
    title: 'Zaqueo',
    reference: 'Lucas 19:1-10',
    characters: 'Jesús, Zaqueo y la multitud',
    message: 'Jesús busca y transforma al que se acerca a Él.',
    clues: [
      'Una calle llena de gente',
      'Un hombre bajito y rico',
      'No puede ver por la multitud',
      'Se sube a un árbol',
      'Un sicómoro',
      'Jesús lo mira y lo llama por su nombre',
    ],
    image: escena3,
  },
  {
    id: 'carcel',
    title: 'Pablo y Silas en la cárcel',
    reference: 'Hechos 16:25-34',
    characters: 'Pablo, Silas, el carcelero y los presos',
    message: 'Aun en la prueba, podemos alabar a Dios.',
    clues: [
      'Una cárcel',
      'Medianoche',
      'Dos hombres presos',
      'Cantan himnos a Dios',
      'Tienen los pies en el cepo',
      'Un terremoto abre todas las puertas',
    ],
    image: escena4,
  },
  {
    id: 'tempestad',
    title: 'Jesús calma la tempestad',
    reference: 'Marcos 4:35-41',
    characters: 'Jesús y los discípulos',
    message: 'Jesús tiene poder sobre la tormenta y sobre nuestro miedo.',
    clues: [
      'Una barca en el mar',
      'De noche',
      'Jesús y sus discípulos',
      'Viento fuerte y olas grandes',
      'Jesús está dormido',
      'Jesús se levanta y ordena calma',
    ],
    image: escena5,
  },
  {
    id: 'mujer',
    title: 'La mujer del flujo de sangre',
    reference: 'Marcos 5:25-34',
    characters: 'Jesús, la mujer y la multitud',
    message: 'La fe que se acerca a Jesús recibe respuesta.',
    clues: [
      'En medio de una multitud',
      'Una mujer enferma por 12 años',
      'Nadie la había podido sanar',
      'Toca el manto de Jesús',
      'Jesús pregunta: “¿Quién me ha tocado?”',
      'Queda sana por su fe',
    ],
    image: escena6,
  },
]
