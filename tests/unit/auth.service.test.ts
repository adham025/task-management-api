import bcrypt from 'bcryptjs';
import { AuthService } from '../../src/services/auth.service';
import { UserRole } from '../../src/common/constants';
import { ConflictError, UnauthorizedError } from '../../src/common/errors';
import { User } from '../../src/entities/user.entity';

/** Minimal in-memory stand-in for UserService. */
function makeUsersMock() {
  return {
    findByEmail: jest.fn(),
    findByEmailWithPassword: jest.fn(),
    create: jest.fn(),
  };
}

function buildUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u1',
    name: 'Jane',
    email: 'jane@example.com',
    passwordHash: 'hash',
    role: UserRole.MEMBER,
    projects: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User;
}

describe('AuthService.register', () => {
  it('hashes the password and always assigns the member role', async () => {
    const users = makeUsersMock();
    users.findByEmail.mockResolvedValue(null);
    users.create.mockImplementation(async (data) => buildUser(data));
    const service = new AuthService(users as never);

    const result = await service.register({
      name: 'Jane',
      email: 'jane@example.com',
      password: 'supersecret',
    });

    const createdWith = users.create.mock.calls[0][0];
    expect(createdWith.role).toBe(UserRole.MEMBER);
    expect(createdWith.passwordHash).not.toBe('supersecret'); // hashed
    await expect(bcrypt.compare('supersecret', createdWith.passwordHash)).resolves.toBe(true);

    // never leaks the hash to callers
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.email).toBe('jane@example.com');
  });

  it('rejects a duplicate email with 409 Conflict', async () => {
    const users = makeUsersMock();
    users.findByEmail.mockResolvedValue(buildUser());
    const service = new AuthService(users as never);

    await expect(
      service.register({ name: 'Jane', email: 'jane@example.com', password: 'supersecret' }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(users.create).not.toHaveBeenCalled();
  });
});

describe('AuthService.login', () => {
  it('returns a JWT and public user on valid credentials', async () => {
    const passwordHash = await bcrypt.hash('supersecret', 4);
    const users = makeUsersMock();
    users.findByEmailWithPassword.mockResolvedValue(buildUser({ passwordHash }));
    const service = new AuthService(users as never);

    const result = await service.login({ email: 'jane@example.com', password: 'supersecret' });

    expect(typeof result.token).toBe('string');
    expect(result.token.split('.')).toHaveLength(3); // header.payload.signature
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('throws 401 when the email is unknown', async () => {
    const users = makeUsersMock();
    users.findByEmailWithPassword.mockResolvedValue(null);
    const service = new AuthService(users as never);

    await expect(
      service.login({ email: 'nobody@example.com', password: 'whatever' }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('throws 401 when the password is wrong', async () => {
    const passwordHash = await bcrypt.hash('the-real-one', 4);
    const users = makeUsersMock();
    users.findByEmailWithPassword.mockResolvedValue(buildUser({ passwordHash }));
    const service = new AuthService(users as never);

    await expect(
      service.login({ email: 'jane@example.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
