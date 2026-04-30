const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('./dist/src/app.module');
const { KeysService } = require('./dist/src/keys/keys.service');

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const keysService = app.get(KeysService);
  
  await keysService.rotateTenantKey('f156aa7d-41d6-474b-9bf2-f89685ae9d7b');
  console.log('Key generated successfully!');
  
  await app.close();
}
bootstrap();
