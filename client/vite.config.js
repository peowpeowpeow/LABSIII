export default {
  base: '/app/',
  server: { proxy: { '/api': 'http://localhost:3000' } }
}
