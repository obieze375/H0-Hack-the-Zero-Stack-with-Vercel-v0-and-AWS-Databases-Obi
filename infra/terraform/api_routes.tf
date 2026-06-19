resource "aws_apigatewayv2_route" "auth_register" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "POST /auth/register"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "auth_login" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "POST /auth/login"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "auth_forgot_username" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "POST /auth/forgot-username"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "auth_forgot_password" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "POST /auth/forgot-password"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "auth_reset_password" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "POST /auth/reset-password"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "auth_me" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "GET /auth/me"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "submit_score" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "POST /scores"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "leaderboard" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "GET /leaderboard"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}

resource "aws_apigatewayv2_route" "my_rank" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "GET /users/me/rank"
  target    = "integrations/${aws_apigatewayv2_integration.api_lambda.id}"
}
