import { defineRouter } from '#q-app/wrappers'
import {
  createRouter,
  createMemoryHistory,
  createWebHistory,
  createWebHashHistory,
} from 'vue-router'
import routes from './routes'
import dashboard from 'src/router/dashboard.js'
import configuration from 'src/router/configuration.js'
import clients from 'src/router/clients.js'
import management from 'src/router/management.js'
import billing from 'src/router/billing.js'
import infrastructure from 'src/router/infrastructure.js'
import services from 'src/router/services.js'
import supports from 'src/router/supports.js'
import operations from 'src/router/operations.js'
import accounting from 'src/router/accounting.js'
import monitoring from 'src/router/monitoring.js'
import { useAuthStore } from 'stores/auth.js'
import { Notify } from 'quasar'

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter(function (/* { store, ssrContext } */) {
  const createHistory = process.env.SERVER
    ? createMemoryHistory
    : process.env.VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes: [
      ...routes,
      ...dashboard,
      ...configuration,
      ...management,
      ...clients,
      ...services,
      ...billing,
      ...infrastructure,
      ...supports,
      ...operations,
      ...accounting,
      ...monitoring,
    ],

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(process.env.VUE_ROUTER_BASE),
  })

  /*
   * Validate auth middleware
   * */

  //  Indica si ya validamos la sesión contra el servidor en esta carga de la app
  let sessionVerified = false

  //  Rutas que solo tienen sentido para usuarios sin sesión
  const guestPaths = ['/login', '/']

  Router.beforeEach(async (to, from, next) => {
    const auth = useAuthStore()
    let isLoggedIn = auth.isAuthenticated

    if (!sessionVerified) {
      //  No confiar en el user persistido en localStorage: la cookie pudo expirar
      isLoggedIn = await auth.fetchUser()
      sessionVerified = true
    } else {
      isLoggedIn = auth.isAuthenticated
    }

    //  Usuario con sesión que intenta ir a login o a la raíz: enviarlo a su home
    if (guestPaths.includes(to.path) && isLoggedIn) return next(auth.homepage)

    if (to.meta.requiresAuth && !isLoggedIn) return next('/login')

    if (to.meta.permission) {
      const requiredPermissions = to.meta.permission

      const hasPermission = requiredPermissions.some((perm) => auth.permissions.includes(perm))

      if (!hasPermission) {
        console.log('Permisos requeridos: ', requiredPermissions)
        console.log('Permisos del usuario: ', auth.permissions)

        Notify.create({
          color: 'red-10',
          message: 'No tienes permisos para acceder a esta sección',
          caption: 'Contacta al administrador si necesitas acceso',
          position: 'top-right',
          timeout: 10000,
          avatar: '/images/logos/iso_wth.png',
          actions: [{ icon: 'close', color: 'white' }],
        })

        //  Evitar bucle: si ya intenta entrar a su home y tampoco tiene permiso, no redirigir
        if (to.path === auth.homepage) return next(false)

        return next(auth.homepage)
      }
    }

    next()
  })

  /*
   * End validate auth middleware
   * */

  return Router
})
