const { handler } = require('../../lambdas/example/hello-world/handler');

test('200 responde Hello from Lambda', async () => {
    const res = await handler({});
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.message).toContain('Hello');
    expect(body.timestamp).toBeDefined();
});
