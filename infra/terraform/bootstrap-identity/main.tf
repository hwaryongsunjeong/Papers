# Preserve this address so the existing papers-user remains tracked during rename.
resource "aws_iam_user" "papers_user" {
  name = "papers-user1"

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_iam_user_policy_attachment" "read_only" {
  user       = aws_iam_user.papers_user.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_user_policy_attachment" "local_dev_signin" {
  user       = aws_iam_user.papers_user.name
  policy_arn = "arn:aws:iam::aws:policy/SignInLocalDevelopmentAccess"
}

resource "aws_iam_user" "additional_users" {
  for_each = toset(["papers-user2", "papers-user3", "papers-user4"])
  name     = each.value

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_iam_user_policy_attachment" "additional_read_only" {
  for_each = aws_iam_user.additional_users
  user     = each.value.name

  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

resource "aws_iam_user_policy_attachment" "additional_local_dev_signin" {
  for_each = aws_iam_user.additional_users
  user     = each.value.name

  policy_arn = "arn:aws:iam::aws:policy/SignInLocalDevelopmentAccess"
}
