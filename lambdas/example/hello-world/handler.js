exports.handler = async (event) => {

    console.log("Event received:", JSON.stringify(event));

    return {
        statusCode: 200,
        body: JSON.stringify({
            message: "Hello from Lambdaaaaaa11! 🚀",
            timestamp: new Date().toISOString()
        })
    };
};