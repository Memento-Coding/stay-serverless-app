exports.handler = async (event) => {

    console.log("Event received:", JSON.stringify(event));

    return {
        statusCode: 200,
        body: JSON.stringify({
            message: "Hello from Lambda at " + new Date().toISOString(),
            timestamp: new Date().toISOString()
        })
    };
};